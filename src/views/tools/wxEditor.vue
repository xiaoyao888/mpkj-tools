<template>
  <div class="editor-app">
    <header class="topbar">
      <div class="brand-area">
        <a-tooltip title="返回工具箱">
          <a-button type="text" aria-label="返回工具箱" @click="router.push('/')">
            <template #icon><ArrowLeftOutlined /></template>
          </a-button>
        </a-tooltip>
        <div class="brand-mark"><EditOutlined /></div>
        <div class="brand-copy">
          <h1>公众号文章编辑器</h1>
          <span>AiEditor</span>
        </div>
      </div>

      <div class="document-title">
        <a-input v-model:value="articleTitle" placeholder="未命名文章" :bordered="false" />
      </div>

      <div class="top-actions">
        <a-tooltip :title="aiConfigured ? 'AI 已配置，点击修改模型' : '配置 AI 模型'">
          <a-button @click="openAISettings">
            <template #icon><RobotOutlined /></template>
            AI 设置
          </a-button>
        </a-tooltip>
        <span v-if="aiConfigured" class="ai-status-dot" title="AI 已就绪"></span>
        <a-button @click="saveDraft">
          <template #icon><SaveOutlined /></template>
          保存
        </a-button>
        <a-button @click="previewOpen = true">
          <template #icon><EyeOutlined /></template>
          预览
        </a-button>
        <a-button type="primary" @click="copyRichText">
          <template #icon><CopyOutlined /></template>
          复制正文
        </a-button>
      </div>
    </header>

    <div class="workspace">
      <aside class="category-panel">
        <a-segmented
          v-model:value="libraryMode"
          block
          :options="libraryModes"
          @change="handleModeChange"
        />
        <a-menu
          class="category-menu"
          mode="inline"
          :selected-keys="[selectedCategory]"
          @click="handleCategoryClick"
        >
          <a-menu-item v-for="item in categoryItems" :key="item.key">
            <template #icon><component :is="item.icon" /></template>
            {{ item.label }}
          </a-menu-item>
        </a-menu>
      </aside>

      <aside class="material-panel">
        <div class="panel-heading">
          <div>
            <strong>{{ selectedCategory }}</strong>
            <span>{{ libraryMode === 'symbols' ? activeSymbols.length : materialTotal }} 项</span>
          </div>
        </div>

        <a-input-search
          v-if="libraryMode !== 'symbols'"
          v-model:value="keyword"
          allow-clear
          placeholder="搜索素材"
          @search="pageNo = 1"
        />

        <div v-if="libraryMode === 'symbols'" class="symbol-grid">
          <button
            v-for="symbol in activeSymbols"
            :key="symbol"
            type="button"
            :title="symbol"
            @click="insertSymbol(symbol)"
          >{{ symbol }}</button>
        </div>

        <template v-else>
          <div v-if="databaseInitializing || materialLoading" class="material-loading">
            <a-spin :tip="databaseInitializing ? '正在初始化素材库' : '正在加载素材'" />
          </div>
          <a-result
            v-else-if="databaseError"
            class="material-error"
            status="error"
            title="素材库加载失败"
            :sub-title="databaseError"
          >
            <template #extra>
              <a-button type="primary" size="small" @click="initializeMaterials">重试</a-button>
            </template>
          </a-result>
          <div v-else-if="materialItems.length" class="material-list">
            <button
              v-for="item in materialItems"
              :key="item.id"
              type="button"
              class="material-card"
              @click="insertMaterial(item)"
            >
              <span class="material-name">{{ item.title }}</span>
              <span class="material-preview" v-html="item.content"></span>
              <span class="tag-row">
                <a-tag v-for="tag in item.keywords" :key="tag">{{ tag }}</a-tag>
              </span>
            </button>
          </div>
          <a-empty v-else class="empty-state" description="没有匹配的素材" />
          <a-pagination
            v-if="!databaseError && materialTotal > pageSize"
            v-model:current="pageNo"
            class="pagination"
            size="small"
            :page-size="pageSize"
            :total="materialTotal"
            :show-size-changer="false"
          />
        </template>
      </aside>

      <main class="editing-panel">
        <div class="editor-meta">
          <div class="editor-state">
            <span class="state-dot" :class="{ ready: editorReady }"></span>
            {{ editorReady ? '编辑器已就绪' : '正在加载编辑器' }}
          </div>
          <div class="meta-actions">
            <span>{{ textCount }} 字</span>
            <a-button
              type="text"
              size="small"
              :loading="imageUploading"
              :disabled="!editorReady"
              title="上传本地图片并插入到光标处"
              @click="pickLocalImages"
            >
              <template #icon><PictureOutlined /></template>
              上传图片
            </a-button>
            <input
              ref="imageInputRef"
              class="local-image-input"
              type="file"
              accept="image/*"
              multiple
              @change="handleLocalImagesChange"
            />
            <a-popconfirm title="确定清空正文吗？" ok-text="清空" cancel-text="取消" @confirm="clearContent">
              <a-button type="text" danger size="small">
                <template #icon><DeleteOutlined /></template>
                清空
              </a-button>
            </a-popconfirm>
          </div>
        </div>

        <div class="editor-section">
          <div ref="editorHost" class="aieditor-host"></div>
        </div>
      </main>
    </div>

    <a-drawer
      v-model:open="previewOpen"
      title="公众号预览"
      placement="right"
      :width="previewWidth"
    >
      <article class="wechat-preview">
        <h1>{{ articleTitle || '未命名文章' }}</h1>
        <div class="preview-meta">公众号文章编辑器</div>
        <div class="preview-content" v-html="wechatHtml"></div>
      </article>
    </a-drawer>

    <a-modal
      v-model:open="aiSettingsOpen"
      title="AI 模型设置"
      :ok-text="aiForm.apiKey ? '保存并启用' : '保存'"
      cancel-text="取消"
      @ok="saveAISettings"
    >
      <div class="ai-settings">
        <a-alert
          type="info"
          show-icon
          message="API Key 仅保存在当前浏览器本地，不会上传到服务器；浏览器会直连模型服务商。"
          class="ai-settings-tip"
        />
        <a-form layout="vertical" class="ai-settings-form">
          <a-form-item label="服务商">
            <a-select v-model:value="aiForm.provider" @change="handleProviderChange">
              <a-select-option v-for="p in aiProviders" :key="p.id" :value="p.id">
                {{ p.name }}（{{ p.model || '自定义' }}）
              </a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item label="模型名称">
            <a-input v-model:value="aiForm.model" placeholder="例如 deepseek-chat" allow-clear />
          </a-form-item>
          <a-form-item label="API Key">
            <a-input-password v-model:value="aiForm.apiKey" placeholder="输入服务商提供的 API Key" allow-clear />
          </a-form-item>
          <a-form-item label="接口地址（可选）">
            <a-input v-model:value="aiForm.baseURL" placeholder="留空使用服务商默认地址" allow-clear />
          </a-form-item>
        </a-form>
        <div class="ai-settings-footer">
          <span v-if="aiConfigured" class="ai-configured-text">当前已启用：{{ aiConfigured.provider }} / {{ aiConfigured.model }}</span>
          <a-button v-if="aiConfigured" type="link" danger size="small" @click="removeAISettings">清除配置</a-button>
        </div>
      </div>
    </a-modal>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { message } from 'ant-design-vue';
import {
  clearEditor,
  createWechatEditor,
  getDraftSnapshot,
  getInnerHtml,
  htmlForWechat,
  insertInlineText,
  insertLocalImages,
  insertMaterialBlock
} from '@/editor/wechatMaterial';
import {
  AI_PROVIDERS,
  buildAIServiceConfig,
  clearAIConfig,
  getProvider,
  loadAIConfig,
  saveAIConfig
} from '@/editor/aiConfig';
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  CalendarOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FileImageOutlined,
  FontSizeOutlined,
  HighlightOutlined,
  NotificationOutlined,
  PictureOutlined,
  ProfileOutlined,
  RobotOutlined,
  SaveOutlined,
  ScissorOutlined,
  TagsOutlined
} from '@ant-design/icons-vue';
import { SYMBOL_GROUPS } from '@/config/symbols';
import { initializeEditorMaterials, queryEditorMaterials } from '@/services/editorMaterialDb';

const router = useRouter();
const store = useStore();
const DRAFT_KEY = 'mpkj-wx-editor-draft';

const libraryModes = [
  { label: '样式', value: 'styles' },
  { label: '模板', value: 'templates' },
  { label: '符号', value: 'symbols' }
];

const styleCategories = [
  { key: '标题', label: '标题', icon: FontSizeOutlined, tids: [1, 20, 21, 37, 46] },
  { key: '正文', label: '正文', icon: ProfileOutlined, tids: [2, 6, 7] },
  { key: '图文', label: '图文', icon: FileImageOutlined, tids: [10, 22, 42, 43, 44, 45] },
  { key: '按钮', label: '按钮', icon: NotificationOutlined, tids: [38] },
  { key: '分割线', label: '分割线', icon: ScissorOutlined, tids: [35, 36] },
  { key: '关注引导', label: '关注引导', icon: HighlightOutlined, tids: [3, 31, 32, 40] },
  { key: '其他', label: '其他', icon: AppstoreOutlined, tids: [0, 5, 14, 25] }
];

const templateCategories = [
  { key: '全部', label: '全部', icon: AppstoreOutlined, tids: [] },
  { key: '轮播', label: '轮播', icon: FileImageOutlined, tids: [45] },
  { key: '互动', label: '互动', icon: TagsOutlined, tids: [22] },
  { key: '动效', label: '动效', icon: CalendarOutlined, tids: [42] }
];

const symbolCategories = SYMBOL_GROUPS.map((group) => ({
  key: group.title,
  label: group.title,
  icon: TagsOutlined
}));

const libraryMode = ref('styles');
const keyword = ref('');
const pageNo = ref(1);
const pageSize = 6;
const materialItems = ref([]);
const materialTotal = ref(0);
const materialLoading = ref(false);
const databaseInitializing = ref(true);
const databaseReady = ref(false);
const databaseError = ref('');
const articleTitle = ref('');
/** 编辑器内部 HTML（含占位节点），用于草稿保存与字数统计 */
const editorContent = ref('');
/** 导出给公众号/预览用的 HTML（素材已还原为原始样式） */
const wechatHtml = ref('');
const editorHost = ref(null);
const editorInstance = shallowRef(null);
const editorReady = ref(false);
const previewOpen = ref(false);
const viewportWidth = ref(window.innerWidth);
const imageInputRef = ref(null);
const imageUploading = ref(false);

// AI 模型配置
const aiProviders = AI_PROVIDERS;
const aiConfigured = ref(null);
const aiSettingsOpen = ref(false);
const aiForm = ref({ provider: 'deepseek', model: '', apiKey: '', baseURL: '' });
let searchTimer = null;
let querySequence = 0;
let suppressNextPageLoad = false;

const selectedCategory = computed({
  get: () => store.getters.getSelectedCategory,
  set: (value) => store.commit('setSelectedCategory', value)
});

const categoryItems = computed(() => {
  if (libraryMode.value === 'templates') return templateCategories;
  if (libraryMode.value === 'symbols') return symbolCategories;
  return styleCategories;
});

const activeSymbols = computed(() => {
  return SYMBOL_GROUPS.find((group) => group.title === selectedCategory.value)?.symbols || [];
});

const textCount = computed(() => {
  if (!wechatHtml.value) return 0;
  const container = document.createElement('div');
  container.innerHTML = wechatHtml.value;
  return (container.textContent || '').replace(/\s/g, '').length;
});
const previewWidth = computed(() => viewportWidth.value < 640 ? '100%' : 430);

function handleModeChange(mode) {
  const first = mode === 'templates'
    ? templateCategories[0].key
    : mode === 'symbols'
      ? symbolCategories[0].key
      : styleCategories[0].key;
  selectedCategory.value = first;
  keyword.value = '';
  pageNo.value = 1;
}

function handleCategoryClick({ key }) {
  selectedCategory.value = key;
  pageNo.value = 1;
}

function getActiveMaterialCategory() {
  const categories = libraryMode.value === 'templates' ? templateCategories : styleCategories;
  return categories.find((item) => item.key === selectedCategory.value) || categories[0];
}

async function loadMaterialPage() {
  if (!databaseReady.value || libraryMode.value === 'symbols') return;

  const sequence = ++querySequence;
  materialLoading.value = true;
  databaseError.value = '';

  try {
    const category = getActiveMaterialCategory();
    const result = await queryEditorMaterials({
      type: libraryMode.value === 'templates' ? 1 : 0,
      tids: category.tids,
      keyword: keyword.value,
      page: pageNo.value,
      pageSize
    });
    if (sequence !== querySequence) return;
    materialItems.value = result.items;
    materialTotal.value = result.total;
  } catch (error) {
    if (sequence !== querySequence) return;
    console.error(error);
    materialItems.value = [];
    materialTotal.value = 0;
    databaseError.value = '无法从本地数据库读取素材，请刷新页面重试';
  } finally {
    if (sequence === querySequence) materialLoading.value = false;
  }
}

async function initializeMaterials() {
  databaseInitializing.value = true;
  databaseError.value = '';
  databaseReady.value = false;

  try {
    await initializeEditorMaterials();
    databaseReady.value = true;
    await loadMaterialPage();
  } catch (error) {
    databaseError.value = error.message || '素材库初始化失败，请刷新页面重试';
  } finally {
    databaseInitializing.value = false;
  }
}

function syncEditorState() {
  editorContent.value = getInnerHtml(editorInstance.value);
  wechatHtml.value = htmlForWechat(editorInstance.value);
}

function handleEditorUpdate() {
  nextTick(syncEditorState);
}

function insertMaterial(item) {
  if (!editorInstance.value) {
    message.warning('编辑器尚未就绪，请稍后再试');
    return;
  }
  insertMaterialBlock(editorInstance.value, item.content);
  nextTick(syncEditorState);
  message.success(`已插入“${item.title}”`);
}

function insertSymbol(symbol) {
  if (!editorInstance.value) return;
  insertInlineText(editorInstance.value, symbol);
  nextTick(syncEditorState);
}

function pickLocalImages() {
  if (!editorInstance.value) {
    message.warning('编辑器尚未就绪，请稍后再试');
    return;
  }
  imageInputRef.value?.click();
}

async function handleLocalImagesChange(event) {
  const input = event.target;
  const files = Array.from(input.files || []);
  // 清空 value，允许连续选择同一张图片
  input.value = '';
  if (!files.length) return;

  imageUploading.value = true;
  try {
    const result = await insertLocalImages(editorInstance.value, files);
    await nextTick();
    syncEditorState();
    if (result.inserted) message.success(`已插入 ${result.inserted} 张图片`);
    if (result.skipped) message.warning(`${result.skipped} 个文件不是图片，已跳过`);
    if (result.failed) message.error(`${result.failed} 张图片读取失败`);
  } finally {
    imageUploading.value = false;
  }
}

function clearContent() {
  clearEditor(editorInstance.value);
  editorContent.value = '';
  wechatHtml.value = '';
}

function saveDraft() {
  const snapshot = getDraftSnapshot(editorInstance.value);
  // 草稿只需要可还原的 JSON；不再重复写入 innerHtml/wechatHtml，
  // 否则内嵌本地图片（Data URL）会在三份副本里重复，很快撑爆 localStorage。
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      title: articleTitle.value,
      format: snapshot.format,
      json: snapshot.json,
      savedAt: Date.now()
    }));
    message.success('草稿已保存');
  } catch (error) {
    console.error(error);
    if (error?.name === 'QuotaExceededError' || error?.code === 22) {
      message.error('本地存储空间不足：正文中的本地图片较大，草稿未保存，请先复制正文备份');
    } else {
      message.error('草稿保存失败，请重试');
    }
  }
}

async function copyRichText() {
  const html = wechatHtml.value;
  if (!html.trim()) {
    message.warning('正文为空');
    return;
  }
  const container = document.createElement('div');
  container.innerHTML = html;
  const plainText = (container.textContent || '').replace(/\s+/g, ' ').trim();
  try {
    if (navigator.clipboard?.write && window.ClipboardItem) {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' })
        })
      ]);
    } else {
      fallbackCopyRichText(html);
    }
    message.success('正文已复制，可粘贴到公众号编辑器');
  } catch (error) {
    console.error(error);
    fallbackCopyRichText(html);
    message.success('正文已复制');
  }
}

function fallbackCopyRichText(html) {
  const container = document.createElement('div');
  container.contentEditable = 'true';
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.innerHTML = html;
  document.body.appendChild(container);
  const range = document.createRange();
  range.selectNodeContents(container);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  document.execCommand('copy');
  selection.removeAllRanges();
  container.remove();
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem(DRAFT_KEY);
    return null;
  }
}

function applyAIService() {
  if (!editorInstance.value) return;
  editorInstance.value.setAIService(buildAIServiceConfig(aiConfigured.value));
}

function openAISettings() {
  const current = aiConfigured.value;
  aiForm.value = {
    provider: current?.provider || 'deepseek',
    model: current?.model || getProvider('deepseek').model,
    apiKey: current?.apiKey || '',
    baseURL: current?.baseURL || ''
  };
  aiSettingsOpen.value = true;
}

function handleProviderChange(provider) {
  const preset = getProvider(provider);
  aiForm.value.model = preset.model || '';
  aiForm.value.baseURL = preset.baseURL || '';
}

function saveAISettings() {
  const form = aiForm.value;
  if (!form.model?.trim()) {
    message.warning('请填写模型名称');
    return;
  }
  if (!form.apiKey?.trim()) {
    message.warning('请填写 API Key');
    return;
  }
  if (!buildAIServiceConfig(form)) {
    message.warning('配置不完整，无法启用 AI');
    return;
  }

  saveAIConfig(form);
  aiConfigured.value = loadAIConfig();
  applyAIService();
  aiSettingsOpen.value = false;
  message.success('AI 模型配置已保存并启用');
}

function removeAISettings() {
  clearAIConfig();
  aiConfigured.value = null;
  applyAIService();
  aiSettingsOpen.value = false;
  message.success('已清除 AI 配置');
}

function mountEditor(draft) {
  const isNewFormat = draft?.format === 'aieditor-wechat-block';
  const initialContent = isNewFormat && draft.json ? draft.json : '<p></p>';

  editorInstance.value = createWechatEditor({
    element: editorHost.value,
    content: initialContent,
    onUpdate: handleEditorUpdate,
    aiService: buildAIServiceConfig(aiConfigured.value)
  });
  editorReady.value = true;
  nextTick(syncEditorState);

  // 兼容 UEditor 时代的旧草稿：整段作为素材原子块导入，避免内联样式被清洗
  if (draft && !isNewFormat && draft.content) {
    window.setTimeout(() => {
      if (!editorInstance.value) return;
      insertMaterialBlock(editorInstance.value, draft.content);
      nextTick(syncEditorState);
      message.info('旧版草稿已整体导入');
    }, 400);
  }
}

function updateViewport() {
  viewportWidth.value = window.innerWidth;
}

watch([libraryMode, selectedCategory, pageNo], () => {
  if (suppressNextPageLoad) {
    suppressNextPageLoad = false;
    return;
  }
  loadMaterialPage();
});

watch(keyword, () => {
  window.clearTimeout(searchTimer);
  if (pageNo.value !== 1) {
    suppressNextPageLoad = true;
    pageNo.value = 1;
  }
  searchTimer = window.setTimeout(loadMaterialPage, 250);
});

onMounted(() => {
  const draft = loadDraft();
  articleTitle.value = draft?.title || '';
  aiConfigured.value = loadAIConfig();
  initializeMaterials();
  mountEditor(draft);
  window.addEventListener('resize', updateViewport, { passive: true });
});

onBeforeUnmount(() => {
  window.clearTimeout(searchTimer);
  querySequence += 1;
  window.removeEventListener('resize', updateViewport);
  editorInstance.value?.destroy?.();
  editorInstance.value = null;
});
</script>

<style scoped>
.editor-app {
  min-height: 100vh;
  color: #27364a;
  background: #eef1f5;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: grid;
  grid-template-columns: minmax(250px, 1fr) minmax(240px, 460px) minmax(320px, 1fr);
  align-items: center;
  gap: 20px;
  min-height: 64px;
  padding: 10px 18px;
  background: #fff;
  border-bottom: 1px solid #dfe4ea;
  box-shadow: 0 2px 8px rgba(31, 45, 61, 0.06);
}

.brand-area,
.brand-copy,
.top-actions,
.panel-heading,
.editor-meta,
.meta-actions {
  display: flex;
  align-items: center;
}

.brand-area {
  gap: 8px;
}

.brand-mark {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  color: #fff;
  background: #1677ff;
  border-radius: 6px;
  font-size: 18px;
}

.brand-copy {
  align-items: baseline;
  gap: 8px;
}

.brand-copy h1 {
  margin: 0;
  color: #1f3045;
  font-size: 18px;
  font-weight: 650;
  letter-spacing: 0;
}

.brand-copy span {
  color: #8a96a8;
  font-size: 11px;
}

.document-title :deep(.ant-input) {
  text-align: center;
  color: #2c3e50;
  font-size: 16px;
  font-weight: 600;
}

.top-actions {
  justify-content: flex-end;
  gap: 8px;
}

.ai-status-dot {
  width: 7px;
  height: 7px;
  margin-left: -4px;
  background: #2aae60;
  border-radius: 50%;
}

.ai-settings-tip {
  margin-bottom: 16px;
}

.ai-settings-form {
  margin-top: 4px;
}

.ai-settings-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 22px;
}

.ai-configured-text {
  color: #7a8798;
  font-size: 12px;
}

.workspace {
  display: grid;
  grid-template-columns: 190px 350px minmax(600px, 1fr);
  gap: 1px;
  height: calc(100vh - 64px);
  min-height: 650px;
  background: #dfe4ea;
}

.category-panel,
.material-panel,
.editing-panel {
  min-width: 0;
  overflow: auto;
  background: #fff;
}

.category-panel {
  padding: 16px 10px;
}

.category-menu {
  margin-top: 14px;
  border-inline-end: 0 !important;
}

.category-menu :deep(.ant-menu-item) {
  height: 40px;
  margin: 3px 0;
  line-height: 40px;
  border-radius: 6px;
}

.material-panel {
  padding: 18px;
}

.panel-heading {
  justify-content: space-between;
  margin-bottom: 14px;
}

.panel-heading strong,
.panel-heading span {
  display: block;
}

.panel-heading strong {
  color: #2b3d52;
  font-size: 16px;
  font-weight: 650;
}

.panel-heading span {
  margin-top: 1px;
  color: #8a96a8;
  font-size: 12px;
}

.material-list {
  display: grid;
  gap: 10px;
  margin-top: 14px;
}

.material-card {
  width: 100%;
  padding: 12px;
  overflow: hidden;
  text-align: left;
  background: #fff;
  border: 1px solid #e1e7ee;
  border-radius: 6px;
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.material-card:hover,
.material-card:focus-visible {
  outline: none;
  border-color: #1677ff;
  box-shadow: 0 3px 12px rgba(22, 119, 255, 0.12);
}

.material-name {
  display: block;
  margin-bottom: 8px;
  color: #34475d;
  font-size: 13px;
  font-weight: 650;
}

.material-preview {
  display: block;
  max-height: 130px;
  overflow: hidden;
  pointer-events: none;
}

.material-preview :deep(*) {
  max-width: 100%;
}

.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 10px;
}

.tag-row :deep(.ant-tag) {
  margin: 0;
  font-size: 11px;
}

.pagination {
  margin-top: 16px;
  text-align: center;
}

.material-loading {
  display: grid;
  min-height: 260px;
  place-items: center;
}

.material-error {
  padding: 42px 0 0;
}

.material-error :deep(.ant-result-title) {
  font-size: 16px;
}

.material-error :deep(.ant-result-subtitle) {
  font-size: 12px;
}

.empty-state {
  margin-top: 70px;
}

.symbol-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(42px, 1fr));
  gap: 6px;
  margin-top: 8px;
}

.symbol-grid button {
  aspect-ratio: 1;
  overflow: hidden;
  color: #34475d;
  background: #f8fafc;
  border: 1px solid #e1e7ee;
  border-radius: 5px;
  cursor: pointer;
  font-size: 18px;
}

.symbol-grid button:hover,
.symbol-grid button:focus-visible {
  outline: none;
  color: #1677ff;
  background: #f0f7ff;
  border-color: #1677ff;
}

.editing-panel {
  display: flex;
  flex-direction: column;
  padding: 18px 22px 24px;
  background: #f6f8fa;
}

.editor-meta {
  flex: 0 0 auto;
  justify-content: space-between;
  min-height: 36px;
  margin-bottom: 8px;
  color: #7a8798;
  font-size: 12px;
}

.editor-state {
  display: flex;
  align-items: center;
  gap: 7px;
}

.state-dot {
  width: 7px;
  height: 7px;
  background: #faad14;
  border-radius: 50%;
}

.state-dot.ready {
  background: #2aae60;
}

.meta-actions {
  gap: 8px;
}

.editor-section {
  flex: 1;
  min-height: 560px;
  padding: 10px;
  overflow: auto;
  background: #fff;
  border: 1px solid #dfe4ea;
  border-radius: 6px;
  box-shadow: 0 5px 20px rgba(31, 45, 61, 0.07);
}

.local-image-input {
  display: none;
}

.aieditor-host {
  min-height: 540px;
}

.editor-section :deep(.aieditor) {
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

/* 素材块在编辑区的占位预览，提示这是一整块公众号素材 */
.editor-section :deep(.wechat-material-block) {
  position: relative;
  margin: 6px 0;
  outline: 1px dashed #d9e2ee;
  outline-offset: 2px;
  cursor: text;
  transition: outline-color 0.15s, box-shadow 0.15s;
}

.editor-section :deep(.wechat-material-block:hover) {
  outline-color: #91caff;
}

.editor-section :deep(.wechat-material-block.is-selected) {
  outline: 2px solid #1677ff;
  outline-offset: 2px;
}

.editor-section :deep(.wechat-material-block.is-editing) {
  outline: 2px solid #1677ff;
  outline-offset: 2px;
  box-shadow: 0 0 0 4px rgba(22, 119, 255, 0.12);
  cursor: text;
}

/* 编辑态角标：告诉用户现在可以直接改素材里的字 */
.editor-section :deep(.wechat-material-block.is-editing)::before {
  content: '编辑中 · Esc 或点空白处退出';
  position: absolute;
  top: -22px;
  left: 0;
  z-index: 5;
  padding: 1px 8px;
  color: #fff;
  font-size: 11px;
  line-height: 20px;
  background: #1677ff;
  border-radius: 4px 4px 4px 0;
  pointer-events: none;
}

.wechat-preview {
  max-width: 677px;
  margin: 0 auto;
  color: #3f3f3f;
}

.wechat-preview > h1 {
  margin: 0 0 10px;
  color: #222;
  font-size: 23px;
  font-weight: 650;
  line-height: 1.4;
  letter-spacing: 0;
}

.preview-meta {
  margin-bottom: 24px;
  color: #8c8c8c;
  font-size: 14px;
}

.preview-content {
  overflow-wrap: anywhere;
  font-size: 16px;
  line-height: 1.8;
}

.preview-content :deep(img) {
  max-width: 100%;
  height: auto;
}

@media (max-width: 1180px) {
  .topbar {
    grid-template-columns: auto minmax(200px, 1fr) auto;
  }

  .workspace {
    grid-template-columns: 170px 300px minmax(520px, 1fr);
    overflow-x: auto;
  }

  .top-actions :deep(.ant-btn span:not(.anticon)) {
    display: none;
  }

  .top-actions :deep(.ant-btn) {
    width: 36px;
    padding-inline: 0;
  }
}

@media (max-width: 1000px) {
  .topbar {
    position: static;
    grid-template-columns: 1fr auto;
    gap: 8px;
  }

  .document-title {
    grid-column: 1 / -1;
    grid-row: 2;
  }

  .brand-copy span {
    display: none;
  }

  .workspace {
    display: flex;
    height: auto;
    min-height: 0;
    overflow: visible;
    flex-direction: column;
    gap: 1px;
  }

  .category-panel,
  .material-panel,
  .editing-panel {
    overflow: visible;
  }

  .category-menu {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .category-menu :deep(.ant-menu-item) {
    width: auto;
  }

  .material-panel {
    max-height: 480px;
    overflow-y: auto;
  }

  .editing-panel {
    padding: 14px 10px 24px;
  }

  .editor-section {
    min-height: 600px;
    padding: 4px;
  }
}
</style>

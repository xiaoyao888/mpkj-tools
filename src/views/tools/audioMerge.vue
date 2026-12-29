<template>
  <main class="merge-container">
    <header class="page-header">
      <div class="header-icon"><SoundOutlined /></div>
      <div>
        <h2>音频合并</h2>
        <p>将多个 MP3 按顺序首尾拼接为一个 MP3，音频仅在当前浏览器中处理，不会上传到服务器</p>
      </div>
    </header>

    <section
      class="upload-area"
      :class="{ dragover: isDragging, disabled: isBusy }"
      role="button"
      tabindex="0"
      @click="triggerFileInput"
      @keydown.enter.prevent="triggerFileInput"
      @keydown.space.prevent="triggerFileInput"
      @dragover.prevent="handleDragOver"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <input
        ref="fileInput"
        type="file"
        accept=".mp3,audio/mpeg,audio/mp3"
        multiple
        hidden
        @change="handleFileSelect"
      >
      <UploadOutlined class="upload-icon" />
      <p class="upload-title">点击选择或拖放 2 个及以上 MP3 文件</p>
      <p class="upload-hint">按列表顺序首尾拼接，最多 50 个文件，单个不超过 500 MB</p>
    </section>

    <section v-if="mergeItems.length" class="file-panel">
      <div class="list-header">
        <div>
          <strong>合并顺序</strong>
          <span>{{ mergeItems.length }} 个文件 · {{ formatFileSize(mergeTotalSize) }}</span>
        </div>
        <a-button type="link" danger :disabled="isBusy" @click="clearMerge">清空</a-button>
      </div>

      <div class="settings-row">
        <label for="bitrate">MP3 音质</label>
        <a-select
          id="bitrate"
          v-model:value="bitrate"
          :disabled="isBusy"
          @change="handleBitrateChange"
        >
          <a-select-option :value="128">标准 · 128 kbps</a-select-option>
          <a-select-option :value="192">较高 · 192 kbps</a-select-option>
          <a-select-option :value="256">高品质 · 256 kbps</a-select-option>
          <a-select-option :value="320">最高 · 320 kbps</a-select-option>
        </a-select>
        <span class="estimate">{{ mergeDurationText }}</span>
      </div>

      <div class="file-list">
        <article
          v-for="(item, index) in mergeItems"
          :key="item.id"
          class="file-item"
        >
          <div class="file-row">
            <span class="merge-index">{{ index + 1 }}</span>
            <div class="file-icon"><FileOutlined /></div>
            <div class="file-details">
              <strong :title="item.file.name">{{ item.file.name }}</strong>
              <span>
                {{ formatFileSize(item.file.size) }}
                <template v-if="item.duration"> · {{ formatDuration(item.duration) }}</template>
              </span>
            </div>
            <a-tooltip title="上移">
              <a-button
                type="text"
                :aria-label="`上移 ${item.file.name}`"
                :disabled="index === 0 || isBusy"
                @click="moveMergeItem(item.id, -1)"
              >
                <template #icon><ArrowUpOutlined /></template>
              </a-button>
            </a-tooltip>
            <a-tooltip title="下移">
              <a-button
                type="text"
                :aria-label="`下移 ${item.file.name}`"
                :disabled="index === mergeItems.length - 1 || isBusy"
                @click="moveMergeItem(item.id, 1)"
              >
                <template #icon><ArrowDownOutlined /></template>
              </a-button>
            </a-tooltip>
            <a-tooltip title="移除文件">
              <a-button
                type="text"
                danger
                :aria-label="`移除 ${item.file.name}`"
                :disabled="isBusy"
                @click="removeMergeItem(item.id)"
              >
                <template #icon><DeleteOutlined /></template>
              </a-button>
            </a-tooltip>
          </div>
        </article>
      </div>
    </section>

    <p v-else-if="!isBusy" class="empty-tip">
      请先添加至少 2 个 MP3 文件，列表中的顺序即合并后的播放顺序
    </p>

    <section v-if="isBusy" class="progress-panel" aria-live="polite">
      <div class="progress-copy">
        <span>{{ statusText }}</span>
        <strong>{{ displayProgress }}%</strong>
      </div>
      <a-progress :percent="displayProgress" :show-info="false" status="active" />
      <p v-if="stage === 'loading'">首次使用需加载约 31 MB 的转换组件，后续访问通常由浏览器缓存。</p>
    </section>

    <section v-if="mergeResult" class="result-panel">
      <div class="list-header">
        <div>
          <strong>合并结果</strong>
          <span>{{ mergeResult.name }} · {{ formatFileSize(mergeResult.blob.size) }}</span>
        </div>
      </div>
      <audio :src="mergeResult.url" controls preload="metadata" class="result-audio"></audio>
      <div class="actions">
        <a-button type="primary" size="large" @click="downloadMerge">
          <template #icon><DownloadOutlined /></template>
          下载 MP3
        </a-button>
      </div>
    </section>

    <div v-if="mergeItems.length" class="actions">
      <a-button
        v-if="!isBusy && canMerge"
        type="primary"
        size="large"
        @click="mergeAudio"
      >
        <template #icon><SwapOutlined /></template>
        合并 {{ mergeItems.length }} 个文件
      </a-button>
      <a-button
        v-else-if="!isBusy"
        size="large"
        disabled
      >
        至少需要 2 个文件才能合并
      </a-button>
      <a-button
        v-if="isBusy"
        danger
        size="large"
        @click="cancelMerge"
      >
        <template #icon><CloseOutlined /></template>
        取消合并
      </a-button>
    </div>

    <section class="notes">
      <h3>使用说明</h3>
      <div class="note-grid">
        <div><SafetyCertificateOutlined /><span><strong>本地处理</strong>音频不离开你的设备</span></div>
        <div><OrderedListOutlined /><span><strong>按序拼接</strong>以上下顺序首尾相连，可拖动调整</span></div>
        <div><SoundOutlined /><span><strong>自动统一</strong>自动统一采样率与声道后合并</span></div>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import { message } from 'ant-design-vue';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CloseOutlined,
  DeleteOutlined,
  DownloadOutlined,
  FileOutlined,
  OrderedListOutlined,
  SafetyCertificateOutlined,
  SoundOutlined,
  SwapOutlined,
  UploadOutlined
} from '@ant-design/icons-vue';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';

const MAX_FILE_SIZE = 500 * 1024 * 1024;
const MAX_FILE_COUNT = 50;
const OUTPUT_FILE = 'output.mp3';
const SAMPLE_RATE = 44100;

const fileInput = ref(null);
const mergeItems = ref([]);
const bitrate = ref(192);
const isDragging = ref(false);
const stage = ref('idle');
const progress = ref(0);
const mergeResult = ref(null);

let nextId = 0;
let ffmpeg = createFFmpeg();
let cancelled = false;
const metadataUrls = new Set();

const isBusy = computed(() => stage.value === 'loading' || stage.value === 'converting');
const displayProgress = computed(() => Math.min(100, Math.max(0, Math.round(progress.value))));
const canMerge = computed(() => mergeItems.value.length >= 2);
const mergeTotalSize = computed(() => mergeItems.value.reduce((sum, item) => sum + item.file.size, 0));
const mergeDurationText = computed(() => {
  const durations = mergeItems.value.map((item) => item.duration);
  if (!durations.length) return '等待添加文件';
  if (durations.every((value) => value > 0)) {
    return `预计合并时长约 ${formatDuration(durations.reduce((sum, value) => sum + value, 0))}`;
  }
  return '时长未知，合并后以实际为准';
});
const statusText = computed(() => {
  if (stage.value === 'loading') return '正在加载转换组件';
  return '正在合并音频';
});

function createFFmpeg() {
  const instance = new FFmpeg();
  instance.on('progress', ({ progress: value }) => {
    if (stage.value !== 'converting' || !Number.isFinite(value)) return;
    progress.value = Math.min(1, Math.max(0, value)) * 100;
  });
  return instance;
}

function triggerFileInput() {
  if (!isBusy.value) fileInput.value?.click();
}

function handleDragOver(event) {
  if (!isBusy.value && event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy';
    isDragging.value = true;
  }
}

function handleDrop(event) {
  isDragging.value = false;
  if (!isBusy.value) addMergeFiles(event.dataTransfer?.files);
}

function handleFileSelect(event) {
  addMergeFiles(event.target.files);
  event.target.value = '';
}

function addMergeFiles(fileList) {
  const incoming = Array.from(fileList || []);
  if (!incoming.length) return;

  const existingKeys = new Set(mergeItems.value.map((item) => fileKey(item.file)));
  let invalidCount = 0;
  let oversizedCount = 0;
  let duplicateCount = 0;
  let limitCount = 0;

  for (const file of incoming) {
    if (!isMp3File(file)) {
      invalidCount += 1;
      continue;
    }
    if (file.size > MAX_FILE_SIZE) {
      oversizedCount += 1;
      continue;
    }
    const key = fileKey(file);
    if (existingKeys.has(key)) {
      duplicateCount += 1;
      continue;
    }
    if (mergeItems.value.length >= MAX_FILE_COUNT) {
      limitCount += 1;
      continue;
    }

    existingKeys.add(key);
    const item = {
      id: ++nextId,
      file,
      duration: 0
    };
    mergeItems.value.push(item);
    loadDuration(item);
  }

  const warnings = [];
  if (invalidCount) warnings.push(`${invalidCount} 个非 MP3 文件`);
  if (oversizedCount) warnings.push(`${oversizedCount} 个超大文件`);
  if (duplicateCount) warnings.push(`${duplicateCount} 个重复文件`);
  if (limitCount) warnings.push(`${limitCount} 个超出数量限制的文件`);
  if (warnings.length) message.warning(`已忽略：${warnings.join('、')}`);
}

function isMp3File(file) {
  return file.name.toLowerCase().endsWith('.mp3') || file.type === 'audio/mpeg' || file.type === 'audio/mp3';
}

function loadDuration(item) {
  const url = URL.createObjectURL(item.file);
  metadataUrls.add(url);
  const audio = new Audio();
  const cleanup = () => {
    URL.revokeObjectURL(url);
    metadataUrls.delete(url);
  };
  audio.preload = 'metadata';
  audio.onloadedmetadata = () => {
    if (Number.isFinite(audio.duration) && mergeItems.value.some((entry) => entry.id === item.id)) {
      item.duration = audio.duration;
    }
    cleanup();
  };
  audio.onerror = cleanup;
  audio.src = url;
}

function moveMergeItem(id, direction) {
  const index = mergeItems.value.findIndex((item) => item.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= mergeItems.value.length) return;
  const list = [...mergeItems.value];
  [list[index], list[target]] = [list[target], list[index]];
  mergeItems.value = list;
  resetMergeResult();
}

function removeMergeItem(id) {
  const index = mergeItems.value.findIndex((item) => item.id === id);
  if (index < 0) return;
  mergeItems.value.splice(index, 1);
  resetMergeResult();
}

function clearMerge() {
  mergeItems.value = [];
  resetMergeResult();
}

async function mergeAudio() {
  if (!canMerge.value || isBusy.value) return;

  cancelled = false;
  progress.value = 0;
  resetMergeResult();
  const engine = ffmpeg;
  const inputNames = mergeItems.value.map((_, index) => `input_${index}.mp3`);

  try {
    if (!engine.loaded) {
      stage.value = 'loading';
      await engine.load({ coreURL, wasmURL });
    }
    if (cancelled) return;

    stage.value = 'converting';
    for (let index = 0; index < mergeItems.value.length; index += 1) {
      await engine.writeFile(inputNames[index], await fetchFile(mergeItems.value[index].file));
    }

    const normalized = inputNames
      .map((_, index) => `[${index}:a]aresample=${SAMPLE_RATE},aformat=sample_fmts=s16:channel_layouts=stereo[a${index}]`)
      .join(';');
    const concatInputs = inputNames.map((_, index) => `[a${index}]`).join('');
    const filter = `${normalized};${concatInputs}concat=n=${inputNames.length}:v=0:a=1[out]`;

    const args = [
      ...inputNames.flatMap((name) => ['-i', name]),
      '-filter_complex', filter,
      '-map', '[out]',
      '-codec:a', 'libmp3lame',
      '-b:a', `${bitrate.value}k`,
      '-id3v2_version', '3',
      OUTPUT_FILE
    ];

    const exitCode = await engine.exec(args);
    if (cancelled) return;
    if (exitCode !== 0) throw new Error(`FFmpeg exited with code ${exitCode}`);

    const data = await engine.readFile(OUTPUT_FILE);
    const blob = new Blob([data], { type: 'audio/mpeg' });
    mergeResult.value = {
      blob,
      url: URL.createObjectURL(blob),
      name: `音频合并_${timestamp()}.mp3`
    };
    message.success('合并完成');
  } catch (error) {
    if (!cancelled) {
      console.error('Failed to merge audio', error);
      message.error('合并失败，请确认文件有效后重试');
    }
  } finally {
    if (engine.loaded) {
      await Promise.allSettled([
        ...inputNames.map((name) => engine.deleteFile(name)),
        engine.deleteFile(OUTPUT_FILE)
      ]);
    }
    stage.value = 'idle';
  }
}

function cancelMerge() {
  cancelled = true;
  ffmpeg.terminate();
  ffmpeg = createFFmpeg();
  stage.value = 'idle';
  progress.value = 0;
  message.info('已取消');
}

function downloadMerge() {
  if (mergeResult.value) downloadUrl(mergeResult.value.url, mergeResult.value.name);
}

function downloadUrl(url, name) {
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function handleBitrateChange() {
  if (mergeResult.value) resetMergeResult();
}

function resetMergeResult() {
  if (mergeResult.value) {
    if (mergeResult.value.url) URL.revokeObjectURL(mergeResult.value.url);
    mergeResult.value = null;
  }
}

function fileKey(file) {
  return `${file.name.toLowerCase()}::${file.size}::${file.lastModified}`;
}

function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toFixed(index ? 1 : 0)} ${units[index]}`;
}

function formatDuration(seconds) {
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const parts = [minutes, secs].map((value) => String(value).padStart(2, '0'));
  return hours ? `${hours}:${parts.join(':')}` : parts.join(':');
}

function timestamp() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}`;
}

onBeforeUnmount(() => {
  resetMergeResult();
  metadataUrls.forEach((url) => URL.revokeObjectURL(url));
  metadataUrls.clear();
  if (ffmpeg.loaded) ffmpeg.terminate();
});
</script>

<style scoped>
.merge-container {
  width: min(880px, calc(100% - 32px));
  margin: 28px auto 48px;
  padding: 28px;
  color: #27364a;
  background: #f8fafc;
  border: 1px solid #dce3ea;
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(31, 45, 61, 0.08);
}

.page-header,
.file-row,
.list-header,
.progress-copy {
  display: flex;
  align-items: center;
}

.page-header {
  gap: 14px;
  margin-bottom: 24px;
}

.header-icon {
  display: grid;
  flex: 0 0 48px;
  height: 48px;
  place-items: center;
  color: #fff;
  background: #1677ff;
  border-radius: 8px;
  font-size: 24px;
}

.page-header h2 {
  margin: 0;
  color: #223247;
  font-size: 24px;
  font-weight: 650;
  letter-spacing: 0;
}

.page-header p {
  margin: 2px 0 0;
  color: #748094;
  font-size: 13px;
}

.upload-area {
  display: grid;
  min-height: 190px;
  padding: 28px;
  place-content: center;
  text-align: center;
  background: #fff;
  border: 2px dashed #b8c4d2;
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.2s, background-color 0.2s;
}

.upload-area:hover,
.upload-area:focus-visible,
.upload-area.dragover {
  outline: none;
  border-color: #1677ff;
  background: #f0f7ff;
}

.upload-area.disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.upload-icon {
  margin-bottom: 12px;
  color: #1677ff;
  font-size: 42px;
}

.upload-title {
  margin: 0;
  color: #2c3e50;
  font-size: 16px;
  font-weight: 600;
}

.upload-hint,
.list-header span,
.file-details span,
.estimate,
.progress-panel p,
.empty-tip {
  color: #8490a1;
  font-size: 12px;
}

.upload-hint {
  margin: 5px 0 0;
}

.file-panel,
.result-panel,
.progress-panel {
  margin-top: 18px;
  padding: 18px;
  background: #fff;
  border: 1px solid #e1e7ee;
  border-radius: 8px;
}

.list-header {
  justify-content: space-between;
  gap: 12px;
}

.list-header strong,
.list-header span {
  display: block;
}

.list-header strong {
  color: #31445a;
  font-weight: 650;
}

.settings-row {
  display: grid;
  grid-template-columns: 90px minmax(180px, 240px) 1fr;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  padding: 14px 0;
  border-top: 1px solid #edf0f4;
  border-bottom: 1px solid #edf0f4;
}

.settings-row label {
  color: #506176;
  font-size: 13px;
  font-weight: 600;
}

.file-list {
  max-height: 480px;
  overflow-y: auto;
}

.file-item {
  padding: 12px 2px;
  border-bottom: 1px solid #edf0f4;
}

.file-item:last-child {
  border-bottom: 0;
}

.file-row {
  gap: 10px;
}

.merge-index {
  display: grid;
  flex: 0 0 24px;
  height: 24px;
  place-items: center;
  color: #fff;
  background: #1677ff;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 650;
}

.file-icon {
  display: grid;
  flex: 0 0 36px;
  height: 36px;
  place-items: center;
  color: #1677ff;
  background: #eaf3ff;
  border-radius: 6px;
  font-size: 17px;
}

.file-details {
  min-width: 0;
  flex: 1;
}

.file-details strong,
.file-details span {
  display: block;
}

.file-details strong {
  overflow: hidden;
  color: #26384d;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-tip {
  margin: 16px 0 0;
  text-align: center;
}

.progress-copy {
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 6px;
  color: #506176;
  font-size: 13px;
}

.progress-copy span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.progress-copy strong {
  color: #1677ff;
  font-weight: 650;
}

.progress-panel p {
  margin: 5px 0 0;
}

.result-audio {
  display: block;
  width: 100%;
  height: 40px;
  margin-top: 12px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 20px;
}

.actions :deep(.ant-btn) {
  min-width: 168px;
}

.notes {
  margin-top: 34px;
  padding-top: 22px;
  border-top: 1px solid #dce3ea;
}

.notes h3 {
  margin: 0 0 14px;
  color: #31445a;
  font-size: 15px;
  font-weight: 650;
}

.note-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
}

.note-grid > div {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  color: #738094;
  font-size: 12px;
}

.note-grid svg {
  flex: 0 0 auto;
  margin-top: 2px;
  color: #1677ff;
  font-size: 17px;
}

.note-grid strong {
  display: block;
  margin-bottom: 2px;
  color: #42556b;
  font-weight: 600;
}

@media (max-width: 640px) {
  .merge-container {
    width: calc(100% - 20px);
    margin-top: 14px;
    padding: 18px;
  }

  .page-header h2 {
    font-size: 20px;
  }

  .upload-area {
    min-height: 170px;
    padding: 24px 12px;
  }

  .settings-row {
    grid-template-columns: 1fr;
    gap: 7px;
  }

  .note-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .actions :deep(.ant-btn) {
    width: 100%;
  }
}
</style>

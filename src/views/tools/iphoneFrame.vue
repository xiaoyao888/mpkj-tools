<template>
  <div
    class="frame-container"
    @dragover.prevent="isDragging = true"
    @dragleave.prevent="isDragging = false"
    @drop.prevent="handleDrop"
  >
    <h2 class="title">iPhone 截图套壳</h2>
    <p class="subtitle">选择机型，批量把截图嵌入 iPhone 机身并导出高清 PNG，所有处理均在本地完成</p>

    <div
      v-if="!items.length"
      class="upload-area"
      :class="{ dragover: isDragging }"
      @click="triggerFileInput"
    >
      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        multiple
        style="display: none"
        @change="handleFileSelect"
      >
      <div class="upload-content">
        <div class="upload-icon">📱</div>
        <p>点击或拖放多张截图到此处</p>
        <p class="hint">支持 PNG / JPG / WebP，单张不超过 20 MB，可继续添加，图片不会上传</p>
      </div>
    </div>

    <template v-else>
      <div class="work-panel">
        <div class="settings-box">
          <div class="field">
            <label>iPhone 机型</label>
            <a-select v-model:value="modelId" class="model-select">
              <a-select-option v-for="m in models" :key="m.id" :value="m.id">{{ m.name }}</a-select-option>
            </a-select>
            <p class="field-tip">屏幕分辨率 {{ model.width }} × {{ model.height }}，截图与机型分辨率一致时效果最佳</p>
          </div>

          <div class="field">
            <label>截图填充方式</label>
            <a-radio-group v-model:value="fit">
              <a-radio-button value="cover">填充（居中裁剪）</a-radio-button>
              <a-radio-button value="contain">适应（完整显示）</a-radio-button>
            </a-radio-group>
          </div>

          <div class="result-card">
            <div class="result-row"><span>当前预览</span><b>{{ activeItem?.name }}</b></div>
            <div class="result-row"><span>原始尺寸</span><b>{{ activeItem?.width }} × {{ activeItem?.height }} px</b></div>
            <div class="result-row"><span>导出尺寸</span><b class="green">{{ outWidth }} × {{ outHeight }} px</b></div>
            <div class="result-row"><span>队列数量</span><b>{{ items.length }} 张</b></div>
          </div>

          <div class="actions">
            <a-button type="primary" :loading="exporting" @click="exportOne">导出当前 PNG</a-button>
            <a-button type="primary" :loading="exporting" @click="exportAll">导出全部 ZIP</a-button>
          </div>
          <div class="actions">
            <a-button @click="triggerFileInput">添加图片</a-button>
            <a-button danger @click="clearAll">清空</a-button>
          </div>
          <input
            ref="fileInput"
            type="file"
            accept="image/*"
            multiple
            style="display: none"
            @change="handleFileSelect"
          >
        </div>

        <div class="preview-box">
          <canvas ref="canvasRef" class="preview-canvas"></canvas>
        </div>
      </div>

      <div class="file-panel">
        <div
          v-for="item in items"
          :key="item.key"
          class="file-item"
          :class="{ active: item.key === activeKey }"
          :title="item.name"
          @click="selectItem(item.key)"
        >
          <img :src="item.url" class="file-thumb" alt="">
          <span class="file-name">{{ item.name }}</span>
          <span class="file-remove" @click.stop="removeItem(item.key)">×</span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { message } from 'ant-design-vue';
import JSZip from 'jszip';

// 屏幕分辨率为各机型原生像素，机身用 Canvas 绘制，无需素材图
const models = [
  { id: '17promax', name: 'iPhone 17 Pro Max / 16 Pro Max（6.9″）', width: 1320, height: 2868, top: 'island' },
  { id: '17pro', name: 'iPhone 17 Pro / 16 Pro（6.3″）', width: 1206, height: 2622, top: 'island' },
  { id: '16', name: 'iPhone 16 / 15（6.1″）', width: 1179, height: 2556, top: 'island' },
  { id: '15promax', name: 'iPhone 15 Pro Max / 14 Pro Max（6.7″）', width: 1290, height: 2796, top: 'island' },
  { id: '14', name: 'iPhone 14 / 13 / 12（6.1″）', width: 1170, height: 2532, top: 'notch' },
  { id: '14plus', name: 'iPhone 14 Plus / 13 Pro Max（6.7″）', width: 1284, height: 2778, top: 'notch' },
  { id: '13mini', name: 'iPhone 13 mini / 12 mini（5.4″）', width: 1080, height: 2340, top: 'notch' },
  { id: 'se', name: 'iPhone SE 3 / 2（4.7″）', width: 750, height: 1334, top: 'home' }
];

const MAX_FILE_SIZE = 20 * 1024 * 1024;

const fileInput = ref(null);
const canvasRef = ref(null);
const isDragging = ref(false);
const modelId = ref('17promax');
const fit = ref('cover');
const items = ref([]);
const activeKey = ref(null);
const exporting = ref(false);
let itemSeq = 0;

const model = computed(() => models.find((m) => m.id === modelId.value) || models[0]);
// 普通机型四边等宽边框；SE 额头和下巴更宽，放听筒与 Home 键
const frame = computed(() => {
  const m = model.value;
  const side = Math.round(m.width * 0.038);
  return {
    side,
    top: m.top === 'home' ? Math.round(m.width * 0.2) : side,
    bottom: m.top === 'home' ? Math.round(m.width * 0.3) : side
  };
});
const outWidth = computed(() => model.value.width + frame.value.side * 2);
const outHeight = computed(() => model.value.height + frame.value.top + frame.value.bottom);
const activeItem = computed(() => items.value.find((it) => it.key === activeKey.value) || null);

function triggerFileInput() {
  fileInput.value?.click();
}

function handleDrop(event) {
  isDragging.value = false;
  if (event.dataTransfer.files?.length) loadFiles(event.dataTransfer.files);
}

function handleFileSelect(event) {
  if (event.target.files?.length) loadFiles(event.target.files);
  event.target.value = '';
}

function readImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ url, img });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片读取失败'));
    };
    img.src = url;
  });
}

async function loadFiles(fileList) {
  const files = Array.from(fileList);
  let added = 0;
  for (const file of files) {
    if (!file.type.startsWith('image/')) {
      message.error(`${file.name} 不是图片文件`);
      continue;
    }
    if (file.size > MAX_FILE_SIZE) {
      message.error(`${file.name} 超过 20 MB，已跳过`);
      continue;
    }
    try {
      const { url, img } = await readImage(file);
      items.value.push({
        key: ++itemSeq,
        name: file.name,
        url,
        image: img,
        width: img.naturalWidth,
        height: img.naturalHeight
      });
      added += 1;
    } catch {
      message.error(`${file.name} 读取失败`);
    }
  }
  if (added) {
    if (!activeKey.value) {
      activeKey.value = items.value[0].key;
    }
    await nextTick();
    render();
  }
}

function selectItem(key) {
  activeKey.value = key;
  render();
}

function removeItem(key) {
  const index = items.value.findIndex((it) => it.key === key);
  if (index === -1) return;
  URL.revokeObjectURL(items.value[index].url);
  items.value.splice(index, 1);
  if (activeKey.value === key) {
    const next = items.value[index] || items.value[index - 1];
    activeKey.value = next ? next.key : null;
  }
  if (items.value.length) render();
}

function clearAll() {
  items.value.forEach((it) => URL.revokeObjectURL(it.url));
  items.value = [];
  activeKey.value = null;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawScreen(ctx, m, f, image) {
  const corner = Math.round(m.width * 0.115);
  ctx.save();
  roundedRect(ctx, f.side, f.top, m.width, m.height, corner);
  ctx.clip();
  ctx.fillStyle = '#000';
  ctx.fillRect(f.side, f.top, m.width, m.height);

  const scale = fit.value === 'cover'
    ? Math.max(m.width / image.naturalWidth, m.height / image.naturalHeight)
    : Math.min(m.width / image.naturalWidth, m.height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, f.side + (m.width - w) / 2, f.top + (m.height - h) / 2, w, h);
  ctx.restore();

  ctx.fillStyle = '#000';
  if (m.top === 'island') {
    const w = Math.round(m.width * 0.32);
    const h = Math.round(m.width * 0.095);
    roundedRect(ctx, f.side + (m.width - w) / 2, f.top + Math.round(m.width * 0.028), w, h, h / 2);
    ctx.fill();
  } else if (m.top === 'notch') {
    const w = Math.round(m.width * 0.42);
    const h = Math.round(m.width * 0.082);
    const x = f.side + (m.width - w) / 2;
    const r = Math.round(m.width * 0.02);
    ctx.beginPath();
    ctx.moveTo(x, f.top);
    ctx.lineTo(x + w, f.top);
    ctx.lineTo(x + w, f.top + h - r);
    ctx.arcTo(x + w, f.top + h, x + w - r, f.top + h, r);
    ctx.lineTo(x + r, f.top + h);
    ctx.arcTo(x, f.top + h, x, f.top + h - r, r);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFrame(canvas, image) {
  const m = model.value;
  const f = frame.value;
  canvas.width = outWidth.value;
  canvas.height = outHeight.value;
  const ctx = canvas.getContext('2d');

  // 机身
  const outerRadius = Math.round(m.width * 0.115) + f.side;
  roundedRect(ctx, 0, 0, canvas.width, canvas.height, outerRadius);
  ctx.fillStyle = '#17181c';
  ctx.fill();
  const edge = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  edge.addColorStop(0, '#4a4f58');
  edge.addColorStop(0.5, '#101114');
  edge.addColorStop(1, '#3a3f47');
  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(3, Math.round(m.width * 0.004));
  ctx.stroke();

  drawScreen(ctx, m, f, image);

  if (m.top === 'home') {
    // 听筒与 Home 键
    const sw = Math.round(m.width * 0.16);
    const sh = Math.round(m.width * 0.016);
    ctx.fillStyle = '#2c2f36';
    roundedRect(ctx, (canvas.width - sw) / 2, Math.round(f.top * 0.45), sw, sh, sh / 2);
    ctx.fill();
    const r = Math.round(m.width * 0.068);
    const cx = canvas.width / 2;
    const cy = f.top + m.height + f.bottom / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0c0d10';
    ctx.fill();
    ctx.strokeStyle = '#3a3f47';
    ctx.lineWidth = Math.max(2, Math.round(m.width * 0.006));
    ctx.stroke();
  }
}

function render() {
  if (!canvasRef.value || !activeItem.value) return;
  drawFrame(canvasRef.value, activeItem.value.image);
}

watch([modelId, fit], render);

function composeBlob(item) {
  const canvas = document.createElement('canvas');
  drawFrame(canvas, item.image);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportOne() {
  if (!activeItem.value) return;
  exporting.value = true;
  try {
    const blob = await composeBlob(activeItem.value);
    if (!blob) {
      message.error('导出失败，请重试');
      return;
    }
    saveBlob(blob, `${activeItem.value.name.replace(/\.[^.]+$/, '')}-${model.value.id}.png`);
    message.success('已导出 PNG');
  } finally {
    exporting.value = false;
  }
}

async function exportAll() {
  if (!items.value.length) return;
  exporting.value = true;
  try {
    const zip = new JSZip();
    const used = new Set();
    for (const item of items.value) {
      const blob = await composeBlob(item);
      if (!blob) continue;
      const base = item.name.replace(/\.[^.]+$/, '');
      let name = `${base}-${model.value.id}.png`;
      let n = 2;
      while (used.has(name)) {
        name = `${base}-${model.value.id}-${n++}.png`;
      }
      used.add(name);
      zip.file(name, blob);
    }
    const content = await zip.generateAsync({ type: 'blob' });
    saveBlob(content, `iphone-frame-${model.value.id}.zip`);
    message.success(`已导出 ${used.size} 张 PNG`);
  } catch {
    message.error('批量导出失败，请重试');
  } finally {
    exporting.value = false;
  }
}
</script>

<style scoped>
.frame-container {
  max-width: 1100px;
  margin: 20px auto;
  padding: 20px;
  background: #f9f9f9;
  border: 1px solid #ccc;
  border-radius: 10px;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
}

.title {
  text-align: center;
  color: #34495e;
  margin-bottom: 8px;
}

.subtitle {
  text-align: center;
  font-size: 12px;
  color: #999;
  margin-bottom: 20px;
}

.upload-area {
  border: 2px dashed #d9d9d9;
  border-radius: 8px;
  background: #fff;
  padding: 60px 20px;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}

.upload-area:hover,
.upload-area.dragover {
  border-color: #789cff;
  background: #f5f8ff;
}

.upload-icon {
  font-size: 40px;
  margin-bottom: 8px;
}

.hint {
  font-size: 12px;
  color: #999;
}

.work-panel {
  display: flex;
  gap: 20px;
  align-items: flex-start;
}

.settings-box {
  flex: none;
  width: 340px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field label {
  display: block;
  font-size: 13px;
  font-weight: bold;
  color: #34495e;
  margin-bottom: 8px;
}

.model-select {
  width: 100%;
}

.field-tip {
  margin: 8px 0 0;
  font-size: 12px;
  color: #999;
  line-height: 1.6;
}

.result-card {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  padding: 12px 14px;
}

.result-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: #666;
  line-height: 2;
}

.result-row b {
  color: #34495e;
  font-weight: normal;
  word-break: break-all;
  text-align: right;
}

.result-row .green {
  color: #52c41a;
}

.actions {
  display: flex;
  gap: 10px;
}

.preview-box {
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: center;
  padding: 20px;
  background: repeating-conic-gradient(#f0f0f0 0% 25%, #fff 0% 50%) 50% / 20px 20px;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
}

.preview-canvas {
  max-width: 100%;
  max-height: 620px;
  width: auto;
  height: auto;
  filter: drop-shadow(0 8px 20px rgba(0, 0, 0, 0.25));
}

.file-panel {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
  padding: 12px;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
}

.file-item {
  position: relative;
  width: 92px;
  padding: 6px;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}

.file-item:hover {
  border-color: #789cff;
}

.file-item.active {
  border-color: #1677ff;
  background: #f0f6ff;
}

.file-thumb {
  display: block;
  width: 100%;
  height: 64px;
  object-fit: contain;
  background: #f5f5f5;
  border-radius: 4px;
}

.file-name {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: #666;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.file-remove {
  position: absolute;
  top: 0;
  right: 0;
  width: 18px;
  height: 18px;
  line-height: 16px;
  text-align: center;
  font-size: 14px;
  color: #fff;
  background: rgba(0, 0, 0, 0.45);
  border-radius: 0 6px 0 6px;
}

.file-remove:hover {
  background: #ff4d4f;
}

@media (max-width: 900px) {
  .work-panel {
    flex-direction: column;
  }

  .settings-box {
    width: 100%;
  }

  .preview-canvas {
    max-height: 480px;
  }
}
</style>

<template>
  <div class="map-container">
    <h2 class="title">腾讯地图选点</h2>
    <p class="subtitle">在地图上绘制点、折线、多边形、圆、矩形、椭圆，实时查看并复制经纬度坐标</p>

    <div class="map-layout">
      <div class="map-panel">
        <div class="tool-control">
          <button
            v-for="tool in tools"
            :key="tool.id"
            class="tool-item"
            :class="{ active: activeType === tool.id }"
            :title="tool.name"
            :style="{ backgroundImage: `url(${tool.icon})` }"
            @click="switchTool(tool.id)"
          ></button>
        </div>
        <div class="map-stage">
          <div ref="mapEl" class="map-el"></div>
          <div v-if="loading" class="map-mask">地图加载中…</div>
          <div v-else-if="loadError" class="map-mask">
            <a-alert type="error" :message="loadError" show-icon />
          </div>
          <div
            class="float-panels"
            @click.stop
            @dblclick.stop
            @mousedown.stop
            @mouseup.stop
            @pointerdown.stop
            @pointerup.stop
            @touchstart.stop
          >
            <div v-show="helpVisible" class="float-card help-card">
              <span>绘制：鼠标左键点击及移动即可绘制图形</span>
              <span>结束绘制：折线、多边形双击结束（多边形自动闭合）；圆形、矩形、椭圆单击结束</span>
              <span>中断：绘制过程中按下 Esc 键可中断</span>
              <span>撤销：绘制折线和多边形时，按 Ctrl+Z 或鼠标右键撤销上一个点</span>
            </div>
            <div v-show="drawVisible" class="float-card draw-card">
              <div class="float-card-title">坐标绘制</div>
              <div class="draw-row">
                <select v-model="drawType" class="draw-select">
                  <option v-for="tool in tools" :key="tool.id" :value="tool.id">{{ tool.name }}</option>
                </select>
                <input v-model="drawInput" class="draw-input" placeholder="粘贴坐标 JSON" />
                <a-button size="small" type="primary" @click="drawFromInput">绘制</a-button>
              </div>
            </div>
          </div>
          <div
            class="map-btns"
            @click.stop
            @dblclick.stop
            @mousedown.stop
            @mouseup.stop
            @pointerdown.stop
            @pointerup.stop
            @touchstart.stop
          >
            <a-button size="small" @click="toggleDraw">绘制</a-button>
            <a-button size="small" @click="helpVisible = !helpVisible">帮助</a-button>
          </div>
        </div>
      </div>

      <aside class="result-panel">
        <div class="result-head">
          <span class="result-title">绘制结果</span>
          <div class="result-actions">
            <a-button size="small" :disabled="!results.length" @click="copyAll">复制全部</a-button>
            <a-button size="small" danger :disabled="!results.length" @click="clearAll">清空</a-button>
          </div>
        </div>
        <div v-if="!results.length" class="result-empty">
          在地图上绘制图形后，坐标会显示在这里
        </div>
        <div v-else class="result-list">
          <div v-for="item in results" :key="item.key" class="result-item">
            <div class="result-item-head">
              <span class="result-item-name">{{ item.label }}</span>
              <a-button type="link" size="small" @click="copyItem(item)">复制</a-button>
            </div>
            <pre class="result-json">{{ item.text }}</pre>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { message } from 'ant-design-vue';
import markerIcon from '@/assets/map_tools/marker_editor.png';
import polylineIcon from '@/assets/map_tools/polyline.png';
import polygonIcon from '@/assets/map_tools/polygon.png';
import circleIcon from '@/assets/map_tools/circle.png';
import rectangleIcon from '@/assets/map_tools/rectangle.png';
import ellipseIcon from '@/assets/map_tools/ellipse.png';

// 腾讯位置服务示例 Key，如需长期使用建议替换为自己的 Key
const TENCENT_MAP_KEY = 'OB4BZ-D4W3U-B7VVO-4PJWW-6TKDJ-WPB77';
const MAP_SCRIPT_ID = 'tencent-map-gljs';

const tools = [
  { id: 'marker', name: '点标记', icon: markerIcon },
  { id: 'polyline', name: '折线', icon: polylineIcon },
  { id: 'polygon', name: '多边形', icon: polygonIcon },
  { id: 'circle', name: '圆形', icon: circleIcon },
  { id: 'rectangle', name: '矩形', icon: rectangleIcon },
  { id: 'ellipse', name: '椭圆', icon: ellipseIcon }
];

let mapApiPromise = null;
function loadMapApi() {
  if (window.TMap) return Promise.resolve(window.TMap);
  if (mapApiPromise) return mapApiPromise;
  mapApiPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById(MAP_SCRIPT_ID);
    const script = existing || document.createElement('script');
    script.id = MAP_SCRIPT_ID;
    script.charset = 'utf-8';
    script.src = `https://map.qq.com/api/gljs?libraries=tools&v=1.exp&key=${TENCENT_MAP_KEY}`;
    script.onload = () => {
      if (window.TMap) resolve(window.TMap);
      else reject(new Error('腾讯地图 API 加载异常'));
    };
    script.onerror = () => {
      mapApiPromise = null;
      script.remove();
      reject(new Error('腾讯地图 API 加载失败，请检查网络后重试'));
    };
    if (!existing) document.head.appendChild(script);
  });
  return mapApiPromise;
}

const mapEl = ref(null);
const activeType = ref('marker');
const loading = ref(true);
const loadError = ref('');
const results = ref([]);
const drawVisible = ref(false);
const helpVisible = ref(false);
const drawType = ref('polygon');
const drawInput = ref('');
const route = useRoute();

let map = null;
let editor = null;
let overlays = null;
let disposed = false;
let lastCoordData = null;

const round = (value) => Number(Number(value));
const toLatLng = (point) => (point ? { lat: round(point.lat), lng: round(point.lng) } : null);
const isLatLng = (value) => value && typeof value.lat === 'number' && typeof value.lng === 'number';

function normalizePaths(paths) {
  if (!Array.isArray(paths)) return [];
  if (paths.length && isLatLng(paths[0])) return paths.map(toLatLng);
  return paths.map(normalizePaths);
}

function extractGeometry(type, geometry) {
  switch (type) {
    case 'marker':
      return { latlng: toLatLng(geometry.position) };
    case 'polyline':
      return { path: normalizePaths(geometry.paths) };
    case 'polygon':
      return { paths: normalizePaths(geometry.paths) };
    case 'circle':
      return { center: toLatLng(geometry.center), radius: geometry.radius };
    case 'rectangle':
      if (geometry.center && geometry.width != null) {
        return { center: toLatLng(geometry.center), width: geometry.width, height: geometry.height };
      }
      if (geometry.bounds) {
        return {
          bounds: {
            northEast: toLatLng(geometry.bounds.northEast),
            southWest: toLatLng(geometry.bounds.southWest)
          }
        };
      }
      return { path: normalizePaths(geometry.paths) };
    case 'ellipse':
      return {
        center: toLatLng(geometry.center),
        majorRadius: geometry.majorRadius,
        minorRadius: geometry.minorRadius
      };
    default:
      return null;
  }
}

function refreshResults() {
  if (!overlays) return;
  const list = [];
  tools.forEach((tool) => {
    const geometries = overlays[tool.id]?.geometries || [];
    geometries.forEach((geometry, index) => {
      list.push({
        key: `${tool.id}-${index}`,
        type: tool.id,
        label: geometries.length > 1 ? `${tool.name} ${index + 1}` : tool.name,
        data: extractGeometry(tool.id, geometry)
      });
    });
  });
  results.value = list.map((item) => ({ ...item, text: JSON.stringify(item.data, null, 2) }));
}

function switchTool(id) {
  if (!editor || activeType.value === id) return;
  activeType.value = id;
  editor.setActiveOverlay(id);
}

function toLatLngObj(point) {
  if (!point || typeof point.lat !== 'number' || typeof point.lng !== 'number') return null;
  return new window.TMap.LatLng(point.lat, point.lng);
}

function normalizeInputPaths(paths) {
  return paths.map((item) => (Array.isArray(item) ? normalizeInputPaths(item) : toLatLngObj(item)));
}

// 根据坐标 JSON 构造对应图层的几何对象
function buildGeometry(type, data) {
  switch (type) {
    case 'marker': {
      const position = toLatLngObj(data);
      return position ? { position } : null;
    }
    case 'polyline': {
      const path = Array.isArray(data) ? data : data && data.path;
      if (!Array.isArray(path)) return null;
      const linePoint = path.map(toLatLngObj);
      return linePoint.length >= 2 && !linePoint.includes(null) ? { path: linePoint } : null;
    }
    case 'polygon': {
      const paths = Array.isArray(data) ? data : data && data.paths;
      if (!Array.isArray(paths) || paths.length < 3) return null;
      return { paths: normalizeInputPaths(paths) };
    }
    case 'circle': {
      const center = data && toLatLngObj(data.center);
      return center && typeof data.radius === 'number' ? { center, radius: data.radius } : null;
    }
    case 'rectangle': {
      const center = data && toLatLngObj(data.center);
      return center && typeof data.width === 'number' && typeof data.height === 'number'
        ? { center, width: data.width, height: data.height }
        : null;
    }
    case 'ellipse': {
      const center = data && toLatLngObj(data.center);
      return center && typeof data.majorRadius === 'number' && typeof data.minorRadius === 'number'
        ? { center, majorRadius: data.majorRadius, minorRadius: data.minorRadius }
        : null;
    }
    default:
      return null;
  }
}

// 取坐标数据中的第一个经纬度
function firstLatLng(data) {
  if (!data) return null;
  if (typeof data.lat === 'number' && typeof data.lng === 'number') return data;
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = firstLatLng(item);
      if (found) return found;
    }
    return null;
  }
  return firstLatLng(data.center || data.path || data.paths || data.latlng || (data.bounds && data.bounds.northEast) || null);
}

// 按坐标输入绘制图形
function drawFromInput() {
  if (!editor || !overlays) {
    message.error('地图未就绪');
    return;
  }
  const raw = drawInput.value.trim();
  if (!raw) {
    message.warning('请粘贴坐标');
    return;
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    message.error('JSON 无效');
    return;
  }
  const geometry = buildGeometry(drawType.value, data);
  const overlay = overlays[drawType.value];
  if (!geometry || !overlay) {
    message.error('格式不符');
    return;
  }
  overlay.setGeometries((overlay.geometries || []).concat([geometry]));
  lastCoordData = data;
  refreshResults();
  const target = firstLatLng(data);
  if (target) map.setCenter(new window.TMap.LatLng(target.lat, target.lng));
  message.success('已绘制');
}

// 绘制悬浮窗开关，打开时定位到最近一次图形的第一个经纬度
function toggleDraw() {
  drawVisible.value = !drawVisible.value;
  if (drawVisible.value && map && lastCoordData) {
    const target = firstLatLng(lastCoordData);
    if (target) map.setCenter(new window.TMap.LatLng(target.lat, target.lng));
  }
}

// 地址栏 ?p= 坐标参数：解析为多边形绘制到地图，并定位到第一个点
function applyQueryParam() {
  const raw = route.query.p || new URLSearchParams(location.search).get('p');
  if (!raw) return;
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    message.warning('地址栏 p 参数不是有效 JSON');
    return;
  }
  const geometry = buildGeometry('polygon', data);
  if (!geometry) {
    message.warning('地址栏 p 参数格式不符');
    return;
  }
  overlays.polygon.setGeometries((overlays.polygon.geometries || []).concat([geometry]));
  refreshResults();
  const target = firstLatLng(data);
  if (target) map.setCenter(new window.TMap.LatLng(target.lat, target.lng));
}

function onDrawComplete(geometry) {
  const type = activeType.value;
  const geo = overlays?.[type]?.geometries?.find((item) => item.id === geometry.id);
  if (geo) lastCoordData = extractGeometry(type, geo);
  refreshResults();
}

function initMap() {
  const TMap = window.TMap;
  map = new TMap.Map(mapEl.value, {
    zoom: 12,
    center: new TMap.LatLng(39.984104, 116.307503)
  });
  overlays = {
    marker: new TMap.MultiMarker({ map }),
    polyline: new TMap.MultiPolyline({ map }),
    polygon: new TMap.MultiPolygon({ map }),
    circle: new TMap.MultiCircle({ map }),
    rectangle: new TMap.MultiRectangle({ map }),
    ellipse: new TMap.MultiEllipse({ map })
  };
  editor = new TMap.tools.GeometryEditor({
    map,
    overlayList: tools.map((tool) => ({ overlay: overlays[tool.id], id: tool.id })),
    actionMode: TMap.tools.constants.EDITOR_ACTION.DRAW,
    activeOverlayId: activeType.value,
    snappable: true
  });
  editor.on('draw_complete', onDrawComplete);
  editor.on('adjust_complete', refreshResults);
  editor.on('delete_complete', refreshResults);
}

function clearAll() {
  if (!overlays) return;
  Object.values(overlays).forEach((overlay) => overlay.setGeometries([]));
  lastCoordData = null;
  refreshResults();
  message.success('已清空地图上的图形');
}

async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function copyItem(item) {
  if (await writeClipboard(item.text)) message.success('坐标已复制');
  else message.error('复制失败，请手动选择文本复制');
}

async function copyAll() {
  const text = JSON.stringify(
    results.value.map((item) => ({ type: item.type, label: item.label, coordinates: item.data })),
    null,
    2
  );
  if (await writeClipboard(text)) message.success('全部坐标已复制');
  else message.error('复制失败，请手动选择文本复制');
}

onMounted(async () => {
  try {
    await loadMapApi();
    if (disposed) return;
    initMap();
    applyQueryParam();
  } catch (error) {
    loadError.value = error.message || '地图加载失败';
  } finally {
    loading.value = false;
  }
});

onBeforeUnmount(() => {
  disposed = true;
  if (editor) {
    editor.off?.('draw_complete', onDrawComplete);
    editor.off?.('adjust_complete', refreshResults);
    editor.off?.('delete_complete', refreshResults);
    editor.destroy?.();
  }
  if (map) map.destroy?.();
  map = null;
  editor = null;
  overlays = null;
});
</script>

<style scoped>
.map-container {
  font-family: Arial, sans-serif;
  max-width: 1200px;
  margin: 20px auto;
  padding: 20px;
  background-color: #f9f9f9;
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

.map-layout {
  display: flex;
  gap: 16px;
  align-items: stretch;
}

.map-panel {
  flex: 1;
  min-width: 0;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  overflow: hidden;
}

.map-stage {
  position: relative;
}

.map-el {
  width: 100%;
  height: 560px;
  background: #eef2f7;
}

.tool-control {
  display: flex;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  background: #fff;
  border-bottom: 1px solid #eee;
}

.tool-item {
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid #fff;
  border-radius: 3px;
  background-color: #fff;
  background-size: 26px 26px;
  background-position: center;
  background-repeat: no-repeat;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.tool-item:hover {
  border-color: #789cff;
}

.tool-item.active {
  border-color: #d5dff2;
  background-color: #d5dff2;
}

.map-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(255, 255, 255, 0.88);
  color: #666;
  font-size: 13px;
  z-index: 20;
}

/* 左下角悬浮面板：帮助卡片 + 坐标绘制卡片 */
.float-panels {
  position: absolute;
  left: 12px;
  bottom: 52px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  max-width: calc(100% - 24px);
  z-index: 1001;
}

.float-card {
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
  overflow: hidden;
}

.help-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-width: 430px;
  padding: 10px 14px;
  font-size: 12px;
  line-height: 1.8;
  color: #666;
}

.draw-card {
  width: 360px;
  max-width: 100%;
}

.float-card-title {
  padding: 8px 12px;
  border-bottom: 1px solid #eee;
  font-size: 13px;
  font-weight: bold;
  color: #34495e;
}

.draw-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
}

.draw-select {
  flex: none;
  width: 82px;
  height: 26px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  font-size: 12px;
  color: #333;
  background: #fff;
}

.draw-input {
  flex: 1;
  min-width: 0;
  height: 26px;
  padding: 0 8px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  font-size: 12px;
  color: #333;
  outline: none;
}

.draw-input:focus {
  border-color: #789cff;
}

.map-btns {
  position: absolute;
  left: 12px;
  bottom: 12px;
  display: flex;
  gap: 8px;
  z-index: 1002;
}

.result-panel {
  flex: none;
  width: 340px;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
}

.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid #eee;
}

.result-title {
  font-size: 14px;
  font-weight: bold;
  color: #34495e;
}

.result-actions {
  display: flex;
  gap: 6px;
}

.result-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  font-size: 12px;
  color: #999;
  text-align: center;
}

.result-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 560px;
  overflow-y: auto;
  padding: 12px;
}

.result-item {
  border: 1px solid #f0f0f0;
  border-radius: 6px;
  overflow: hidden;
}

.result-item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 0;
}

.result-item-name {
  font-size: 12px;
  font-weight: bold;
  color: #34495e;
}

.result-json {
  margin: 0;
  padding: 8px 10px 10px;
  font-size: 11px;
  line-height: 1.5;
  color: #666;
  white-space: pre-wrap;
  word-break: break-all;
  background: #fafafa;
}

@media (max-width: 900px) {
  .map-layout {
    flex-direction: column;
  }

  .result-panel {
    width: 100%;
  }

  .map-el {
    height: 420px;
  }

  .result-list {
    max-height: 320px;
  }
}
</style>

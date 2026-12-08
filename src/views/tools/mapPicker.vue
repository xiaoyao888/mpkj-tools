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
        </div>
        <div class="map-tips">
          <span>绘制：鼠标左键点击及移动即可绘制图形</span>
          <span>结束绘制：折线、多边形双击结束（多边形自动闭合）；圆形、矩形、椭圆单击结束</span>
          <span>中断：绘制过程中按下 Esc 键可中断</span>
          <span>撤销：绘制折线和多边形时，按 Ctrl+Z 或鼠标右键撤销上一个点</span>
        </div>
      </div>

      <aside class="result-panel">
        <div class="result-head">
          <span class="result-title">绘制结果<em v-if="results.length">（{{ results.length }}）</em></span>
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

let map = null;
let editor = null;
let overlays = null;
let disposed = false;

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
  editor.on('draw_complete', refreshResults);
  editor.on('adjust_complete', refreshResults);
  editor.on('delete_complete', refreshResults);
}

function clearAll() {
  if (!overlays) return;
  Object.values(overlays).forEach((overlay) => overlay.setGeometries([]));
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
  } catch (error) {
    loadError.value = error.message || '地图加载失败';
  } finally {
    loading.value = false;
  }
});

onBeforeUnmount(() => {
  disposed = true;
  if (editor) {
    editor.off?.('draw_complete', refreshResults);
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

.map-tips {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 14px;
  border-top: 1px solid #eee;
  font-size: 12px;
  color: #999;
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

.result-title em {
  font-style: normal;
  font-weight: normal;
  font-size: 12px;
  color: #999;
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

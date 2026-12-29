<template>
  <div class="page-layout">
    <!-- 大屏：顶部横向菜单 -->
    <a-menu
      v-if="!isMobile"
      class="top-menu"
      v-model:selectedKeys="current"
      mode="horizontal"
      :items="items"
      @click="handleClick"
    />

    <!-- 小屏：顶部栏 + 左侧抽屉菜单 -->
    <header v-else class="mobile-header">
      <a-button type="text" class="menu-btn" aria-label="打开菜单" @click="drawerOpen = true">
        <template #icon><MenuOutlined /></template>
      </a-button>
      <span class="mobile-title">{{ currentTitle }}</span>
    </header>

    <a-drawer
      v-model:open="drawerOpen"
      placement="left"
      :width="280"
      :closable="false"
      class="mobile-drawer"
    >
      <div class="drawer-head">
        <span>工具大全</span>
        <a-button type="text" aria-label="关闭菜单" @click="drawerOpen = false">
          <template #icon><CloseOutlined /></template>
        </a-button>
      </div>
      <a-menu
        class="side-menu"
        v-model:selectedKeys="current"
        mode="inline"
        :items="items"
        @click="handleClick"
      />
    </a-drawer>

    <router-view></router-view>
  </div>
</template>

<script setup>
import { computed, h, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CloseOutlined, MenuOutlined } from '@ant-design/icons-vue';
import { MENU_GROUPS } from '@/config/menus';

const BREAKPOINT = 768;

const router = useRouter();
const route = useRoute();

const current = ref([]);
const isMobile = ref(false);
const drawerOpen = ref(false);

let mediaQuery = null;

// 图标需以 VNode 传入：ant-design-vue 会把函数式图标当普通函数调用，
// 导致 @ant-design/icons-vue 7.x 访问 context.attrs 时报错
const iconNode = (comp) => h(comp);

// 首页 + 各分类子菜单
const items = [
  { key: '/', label: '首页', title: '首页' },
  ...MENU_GROUPS.map((group) => ({
    key: group.key,
    label: group.title,
    title: group.title,
    icon: iconNode(group.icon),
    children: group.children.map((t) => ({
      key: t.path,
      label: t.name,
      title: t.desc || t.name
    }))
  }))
];

const currentTitle = computed(() => route.meta.title || '工具大全');

function updateBreakpoint() {
  isMobile.value = mediaQuery.matches;
  if (!isMobile.value) drawerOpen.value = false;
}

function handleClick({ key }) {
  router.push(key);
  drawerOpen.value = false;
}

// 让菜单选中态跟随当前路由
watch(
  () => route.path,
  (path) => {
    current.value = [path];
  },
  { immediate: true }
);

onMounted(() => {
  mediaQuery = window.matchMedia(`(max-width: ${BREAKPOINT - 1}px)`);
  updateBreakpoint();
  mediaQuery.addEventListener('change', updateBreakpoint);
});

onBeforeUnmount(() => {
  mediaQuery?.removeEventListener('change', updateBreakpoint);
});
</script>

<style scoped>
.page-layout {
  width: 100%;
}

.top-menu {
  width: 100%;
  z-index: 1000;
  background-color: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.mobile-header {
  position: sticky;
  top: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  background: #fff;
  border-bottom: 1px solid #e1e7ee;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.menu-btn {
  font-size: 18px;
}

.mobile-title {
  color: #223247;
  font-size: 16px;
  font-weight: 650;
}

.mobile-drawer :deep(.ant-drawer-body) {
  padding: 0;
}

.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #edf0f4;
  color: #223247;
  font-size: 15px;
  font-weight: 650;
}

.side-menu {
  border-inline-end: none;
}
</style>

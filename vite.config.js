import { fileURLToPath, URL } from 'node:url'
import { copyFileSync } from 'node:fs'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { editorImageAssetsPlugin } from './build/editorImageAssetsPlugin.js'

const editorImageDirectory = fileURLToPath(new URL('./src/assets/editor_image', import.meta.url))

// history 模式下，静态托管（GitHub Pages 等）刷新深层路由会 404。
// 构建完成后复制 index.html 为 404.html，让服务端把未知路径回退到 SPA。
function spa404FallbackPlugin() {
  return {
    name: 'spa-404-fallback',
    apply: 'build',
    closeBundle() {
      const dist = fileURLToPath(new URL('./dist', import.meta.url))
      copyFileSync(`${dist}/index.html`, `${dist}/404.html`)
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    editorImageAssetsPlugin({ sourceDirectory: editorImageDirectory }),
    spa404FallbackPlugin()
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  optimizeDeps: {
    // @ffmpeg/ffmpeg creates its worker from a package-relative URL.
    // Pre-bundling moves the module and breaks that URL in development.
    exclude: ['@ffmpeg/ffmpeg'],
  },
})

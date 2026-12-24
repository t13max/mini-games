import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {fileURLToPath} from 'node:url'

/**
 * 独立打开游戏目录时使用相对资源路径, 与大厅共用同一份网页入口.
 */
export default defineConfig({
    root: fileURLToPath(new URL('./web/', import.meta.url)),
    base: './',
    define: {'import.meta.env.KITTY_STANDALONE': true},
    publicDir: false,
    plugins: [vue()],
    server: {fs: {allow: [fileURLToPath(new URL('./', import.meta.url))]}},
    build: {outDir: '../outputs/web', emptyOutDir: true}
})

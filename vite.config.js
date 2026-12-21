import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { readdirSync, existsSync } from 'node:fs'

const root = resolve('apps/web')
const pages = [
  'index.html',
  ...readdirSync(root).map((id) => id + '/index.html'),
]
  .map((path) => resolve(root, path))
  .filter((path) => existsSync(path))
export default defineConfig({
  root,
  base: '/mini-games/',
  plugins: [vue()],
  build: {
    outDir: resolve('dist'),
    emptyOutDir: true,
    rollupOptions: { input: pages },
  },
  test: { root: process.cwd(), include: ['games/**/*.test.js'] },
})

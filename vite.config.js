import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readdirSync, existsSync } from 'node:fs'

const base = '/mini-games/'
// 源码按游戏放在一起，发布时保留已分享的短网址。
const entries = new Map([['index.html', 'platform/web/index.html']])
for (const id of readdirSync('games')) {
  const source = `games/${id}/web/index.html`
  if (!existsSync(source)) continue
  const url = id === 'shoushou26' ? 'shoushou26.html' : `${id}/index.html`
  entries.set(url, source)
}

const gamePages = {
  name: 'mini-games-pages',
  enforce: 'post',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = new URL(req.url, 'http://localhost')
      if (url.pathname.startsWith(base)) {
        const path = url.pathname.slice(base.length).replace(/(^|\/)$/, '$1index.html')
        const source = entries.get(path)
        if (source) req.url = base + source + url.search
      }
      next()
    })
  },
  generateBundle(_, bundle) {
    for (const [url, source] of entries) {
      const page = bundle[source]
      if (!page) this.error('缺少入口 ' + source)
      delete bundle[source]
      page.fileName = url
      bundle[url] = page
    }
  },
}

export default defineConfig({
  base,
  publicDir: false,
  appType: 'mpa',
  plugins: [vue(), gamePages],
  build: { rollupOptions: { input: [...entries.values()] } },
  test: { include: ['games/**/*.test.{js,ts}'] },
})

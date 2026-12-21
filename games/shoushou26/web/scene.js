import { byId, portrait, reduced } from './dom.js'
import { decodeSprite } from './sprite.js'
import landscape from '../assets/backgrounds/bg.webp'
import vertical from '../assets/backgrounds/portrait.webp'

const images = import.meta.glob('../assets/actors/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function createScene(cast, onActivate) {
  const scene = byId('scene')
  const speech = byId('speech')
  let speechTimer
  function say(name, line, x, y) {
    clearTimeout(speechTimer)
    const author = document.createElement('b')
    author.textContent = name
    speech.replaceChildren(author, line)
    const left = (scene.clientWidth * x) / 100 - speech.offsetWidth / 2
    speech.style.left =
      Math.max(8, Math.min(left, scene.clientWidth - speech.offsetWidth - 8)) +
      'px'
    speech.style.top = y + '%'
    speechTimer = setTimeout(() => speech.replaceChildren(), 3800)
  }

  const friends = byId('friends')
  const layout = () => (portrait.matches ? 'tall' : 'wide')
  const actors = new Map()
  let selected, drag, hovered
  class Actor {
    constructor(config) {
      this.config = config
      this.positions = {}
      this.index = 0
      const el = (this.el = document.createElement('button'))
      el.className = 'actor'
      el.id = config.id
      el.setAttribute('aria-label', config.name)
      el.setAttribute('aria-pressed', 'false')
      el.onclick = () => this.activate()
      for (const x of config.candles || []) {
        const candle = document.createElement('i')
        candle.className = 'candle'
        candle.style.left = x - 2 + '%'
        el.append(candle)
      }
      if (config.star) {
        this.marker = document.createElement('span')
        this.marker.className = 'marker'
        this.marker.textContent = '★'
        this.marker.setAttribute('aria-hidden', 'true')
        el.append(this.marker)
      }
      friends.append(el)
      this.place()
      this.replace(this.original)
    }
    get original() {
      return images['../assets/actors/' + this.config.id + '.webp']
    }
    get position() {
      return this.positions[layout()] || this.config[layout()]
    }
    place() {
      const [x, y, w] = this.position
      this.el.style.left = x + '%'
      this.el.style.top = y + '%'
      // 用已排版的场景尺寸计算角色宽度，首帧尚未取得尺寸时按百分比显示。
      const limit = scene.clientHeight * (portrait.matches ? 0.58 : 1.66)
      const base = Math.min(scene.clientWidth, limit)
      this.el.style.width = base ? (base * w) / 100 + 'px' : w + '%'
    }
    moveTo(x, y) {
      this.positions[layout()] = [x, y, this.position[2]]
      this.place()
    }
    async replace(src) {
      const token = (this.loading = Symbol())
      const sprite = await decodeSprite(src)
      if (token !== this.loading) return
      this.sprite?.img.remove()
      this.sprite = sprite
      this.el.prepend(sprite.img)
    }
    reset() {
      this.positions = {}
      this.place()
      this.replace(this.original)
    }
    hit(x, y) {
      if (!this.sprite || this.el.hidden) return false
      if (this.marker?.isConnected) {
        const star = this.marker.getBoundingClientRect()
        if (
          x >= star.left - 6 &&
          x <= star.right + 6 &&
          y >= star.top - 6 &&
          y <= star.bottom + 6
        )
          return true
      }
      const rect = this.sprite.img.getBoundingClientRect()
      const u = (x - rect.left) / rect.width,
        v = (y - rect.top) / rect.height
      return (
        this.sprite.contains(u, v) ||
        (v >= -0.15 &&
          v < 0.3 &&
          this.config.candles?.some((c) => Math.abs(u * 100 - c) < 3))
      )
    }
    say(line) {
      const [x, y] = this.position
      say(
        this.config.name,
        line,
        x,
        Math.max(
          20,
          y - ((100 * this.el.offsetHeight) / scene.clientHeight) * 0.42,
        ),
      )
    }
    jump() {
      if (!reduced.matches)
        this.el.animate(
          [{ translate: '0 0' }, { translate: '0 -5%' }, { translate: '0 0' }],
          300,
        )
    }

    activate() {
      select(this)
      this.jump()
      onActivate(this)
    }
  }
  function select(actor) {
    selected?.el.setAttribute('aria-pressed', 'false')
    selected = actor
    actor?.el.setAttribute('aria-pressed', 'true')
    speech.replaceChildren()
    byId('tools').hidden = !actor
    byId('target').textContent = actor?.config.name || ''
  }
  function pick(event) {
    return [...actors.values()]
      .reverse()
      .find((a) => a.hit(event.clientX, event.clientY))
  }
  function hover(actor) {
    hovered?.el.classList.remove('hover')
    hovered = actor
    actor?.el.classList.add('hover')
    friends.style.cursor = actor ? 'grab' : 'default'
  }
  friends.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    const actor = pick(e)
    select(actor)
    if (!actor) return
    friends.setPointerCapture(e.pointerId)
    drag = {
      actor,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      start: actor.position,
    }
  }
  friends.onpointermove = (e) => {
    if (!drag) return hover(pick(e))
    if (e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 5) return
    drag.moved = true
    const limit = (n) => Math.min(95, Math.max(5, n))
    drag.actor.moveTo(
      limit(drag.start[0] + (100 * dx) / scene.clientWidth),
      limit(drag.start[1] + (100 * dy) / scene.clientHeight),
    )
  }
  friends.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    if (!drag.moved) drag.actor.activate()
    drag = null
  }
  friends.onlostpointercapture = () => {
    drag = null
  }
  friends.onpointerleave = () => hover(null)
  byId('close').onclick = () => select(null)
  byId('reset').onclick = () => selected.reset()
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') select(null)
  })
  byId('swap').onclick = () => {
    const actor = selected
    const file = document.createElement('input')
    file.type = 'file'
    file.accept = 'image/png,image/webp,image/jpeg'
    file.onchange = async () => {
      if (!file.files.length) return
      const url = URL.createObjectURL(file.files[0])
      try {
        await actor.replace(url)
      } catch {
        actor.say('图片读取失败，请换一张试试。')
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    file.click()
  }
  function backdrop() {
    byId('art').src = byId('ambient').src = portrait.matches
      ? vertical
      : landscape
  }
  backdrop()
  for (const config of cast) actors.set(config.id, new Actor(config))
  function relayout() {
    backdrop()
    drag = null
    actors.forEach((actor) => actor.place())
  }
  const resizeActors = () => actors.forEach((actor) => actor.place())
  if (window.ResizeObserver) new ResizeObserver(resizeActors).observe(scene)
  else window.addEventListener('resize', resizeActors)
  window.addEventListener('pageshow', resizeActors)
  if (portrait.addEventListener) portrait.addEventListener('change', relayout)
  else portrait.addListener(relayout)

  window.addEventListener('resize', () => speech.replaceChildren())

  return { actors, select, say }
}

const IMAGES = import.meta.glob(['../assets/*.webp', '!../assets/night.webp'], {
  eager: true,
  import: 'default',
})
const masks = new WeakMap()
const SIZE = 192

/**
 * 图片按原比例显示, 只在解码后读取一次透明度.
 */
export function mountSprite(button, id) {
  const image = new Image()
  image.alt = ''
  image.draggable = false
  image.onload = () => {
    button.classList.remove('broken')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, SIZE, SIZE)
    masks.set(image, ctx.getImageData(0, 0, SIZE, SIZE).data)
  }
  image.onerror = () => {
    button.classList.add('broken')
  }
  image.src = IMAGES[`../assets/${id}.webp`]
  button.querySelector('i').append(image)
}

/**
 * 按绘制顺序查找实际点中的图案. 透明处继续检查下层, 钟的文字也可点.
 */
export function pick({ x, y }) {
  for (const element of document.elementsFromPoint(x, y)) {
    if (element.matches('#clock b')) return element.parentElement
    if (!element.matches('.actor, #clock, #fire')) continue
    const image = element.querySelector('img')
    const mask = masks.get(image)
    if (element.classList.contains('broken')) return element
    if (!mask) continue
    if (isOpaque(mask, image.getBoundingClientRect(), x, y)) return element
  }
}

/**
 * 将视口坐标映射到蒙版, 避免超出右边缘的坐标误读下一行.
 */
export function isOpaque(mask, rect, x, y) {
  const col = Math.floor(((x - rect.left) * SIZE) / rect.width)
  const row = Math.floor(((y - rect.top) * SIZE) / rect.height)
  if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) return false
  return mask[(row * SIZE + col) * 4 + 3] > 40
}

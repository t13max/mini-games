// 先用普通图片加载角色。透明命中检测按需建立小尺寸蒙版，不阻塞显示。
function alphaMask(img) {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 192)
  const h = (canvas.height = 192)
  try {
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, w, h)
    return ctx.getImageData(0, 0, w, h).data
  } catch {
    // 内置浏览器可能限制像素读取，仍允许按角色范围点击。
    return null
  } finally {
    canvas.width = canvas.height = 0
  }
}

export async function decodeSprite(src) {
  const img = new Image()
  img.alt = ''
  img.draggable = false
  await new Promise((resolve, reject) => {
    img.onload = resolve
    img.onerror = reject
    img.src = src
  })
  let mask
  return {
    img,
    contains(x, y) {
      if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return false
      if (mask === undefined) mask = alphaMask(img)
      return (
        !mask ||
        mask[(Math.floor(y * 192) * 192 + Math.floor(x * 192)) * 4 + 3] > 40
      )
    },
  }
}

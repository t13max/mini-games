/**
 * 根据本轮已过毫秒数计算倒数, 庆祝和下一轮就绪状态.
 */
export function phaseAt(elapsed) {
  if (elapsed < 3000) return Math.ceil((3000 - elapsed) / 1000)
  return elapsed < 8500 ? '2027' : ''
}

/**
 * 触屏允许更大抖动, 长按进入蓄力, 只有拖动后才能投球.
 */
export function gesture(distance, elapsed, isTouch) {
  if (distance >= (isTouch ? 16 : 8)) return 'throw'
  return elapsed >= 350 ? 'charge' : 'tap'
}

/**
 * 蓄力提高初速, 抛物线两端始终经过起点和落点.
 */
export function snowArc(from, to, charge) {
  const duration = 440 - 210 * Math.min(1, charge / 900)
  const height = Math.min(120, Math.hypot(to.x - from.x, to.y - from.y) * 0.32)
  return {
    duration,
    point: (t) => ({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t - 4 * height * t * (1 - t),
    }),
  }
}

/**
 * 预览和松手共用同一落点. 球心在透明处时检查球边, 拖回投手或移出画面取消.
 */
export function planShot(aim, thrower, width, height, actorAt) {
  if (aim.x < 0 || aim.y < 0 || aim.x >= width || aim.y >= height) return
  const direct = actorAt(aim)
  if (direct === thrower) return
  if (direct >= 0) return { index: direct, to: aim }
  for (const [dx, dy] of [
    [0, -9],
    [0, 9],
    [-9, 0],
    [9, 0],
  ]) {
    const index = actorAt({ x: aim.x + dx, y: aim.y + dy })
    if (index >= 0 && index !== thrower) return { index, to: aim }
  }
  return { index: -1, to: aim }
}

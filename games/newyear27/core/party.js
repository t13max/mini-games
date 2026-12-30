/**
 * 根据本轮已过毫秒数计算倒数, 庆祝和下一轮就绪状态.
 */
export function phaseAt(elapsed) {
  if (elapsed < 10000) return Math.ceil((10000 - elapsed) / 1000)
  return elapsed < 15500 ? '2027' : ''
}

/**
 * 取落点覆盖范围内最近的伙伴, 排除投手.
 */
export function findTarget(points, thrower, aim) {
  let nearest = -1
  let distance = Infinity
  points.forEach(({ x, y, radius }, i) => {
    const gap = Math.hypot(x - aim.x, y - aim.y)
    if (i !== thrower && gap <= radius && gap < distance) {
      nearest = i
      distance = gap
    }
  })
  return nearest
}

/**
 * 蓄力提高初速, 抛物线两端始终经过起点和落点.
 */
export function snowArc(from, to, charge) {
  const duration = 650 - 300 * Math.min(1, charge / 900)
  const height = Math.min(120, Math.hypot(to.x - from.x, to.y - from.y) * 0.32)
  return {
    duration,
    point: (t) => ({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t - 4 * height * t * (1 - t),
    }),
  }
}

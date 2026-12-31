import { readFileSync } from 'node:fs'
import manifest from '../manifest.js'
import { it, expect } from 'vitest'
import { phaseAt, gesture, snowArc, planShot } from '../core/party.js'
import { isOpaque } from '../web/sprite.js'

it('透明区域和图像外部不响应, 可见部分按显示尺寸命中', () => {
  const mask = new Uint8ClampedArray(192 * 192 * 4)
  mask[192 * 4 + 3] = 255
  const rect = { left: 10, top: 20, width: 96, height: 384 }
  expect(isOpaque(mask, rect, 10, 20)).toBe(false)
  expect(isOpaque(mask, rect, 10, 22)).toBe(true)
  expect(isOpaque(mask, rect, 106, 20)).toBe(false)
})

it('隐藏大厅入口, 开发短网址下仍能定位游戏资源', () => {
  expect(manifest.hidden).toBe(true)
  const html = readFileSync(
    new URL('../web/index.html', import.meta.url),
    'utf8',
  )
  for (const file of ['web/main.js', 'web/style.css', 'assets/winter.wav']) {
    expect(html).toContain('"/games/newyear27/' + file + '"')
  }
})

it('完整倒数后庆祝, 结束可重开', () => {
  expect([0, 999, 1000, 2999, 3000, 8499, 8500].map(phaseAt)).toEqual([
    3,
    3,
    2,
    1,
    '2027',
    '2027',
    '',
  ])
})
it('轻触容许手指抖动, 长按不误触, 拖动才投球', () => {
  expect(gesture(10, 220, true)).toBe('tap')
  expect(gesture(10, 350, true)).toBe('charge')
  expect(gesture(16, 360, true)).toBe('throw')
  expect(gesture(8, 150, false)).toBe('throw')
})
it('蓄力缩短飞行时间但不改变落点', () => {
  const from = { x: 0, y: 15 },
    to = { x: 100, y: 15 }
  const arc = snowArc(from, to, 1500)
  expect(arc.duration).toBeLessThan(snowArc(from, to, 0).duration)
  expect(arc.duration).toBe(snowArc(from, to, 900).duration)
  expect(arc.point(0)).toEqual(from)
  expect(arc.point(0.5).y).toBeLessThan(15)
  expect(arc.point(1)).toEqual(to)
})

it('雪球擦边命中仍落在手指位置, 拖回投手或移出画面取消', () => {
  const aimAt = (x) =>
    planShot({ x, y: 30 }, 0, 200, 100, (p) =>
      p.x < 30 ? 0 : p.x >= 100 ? 1 : -1,
    )
  expect(aimAt(110)).toEqual({ index: 1, to: { x: 110, y: 30 } })
  expect(aimAt(95)).toEqual({ index: 1, to: { x: 95, y: 30 } })
  expect(aimAt(50)).toEqual({ index: -1, to: { x: 50, y: 30 } })
  expect(aimAt(15)).toBeUndefined()
  expect(aimAt(200)).toBeUndefined()
})

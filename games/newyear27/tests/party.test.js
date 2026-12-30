import { readFileSync } from 'node:fs'
import manifest from '../manifest.js'
import { it, expect } from 'vitest'
import { phaseAt, findTarget, snowArc } from '../core/party.js'

it('隐藏大厅入口, 开发短网址下仍能定位游戏资源', () => {
  expect(manifest.hidden).toBe(true)
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8')
  for (const file of ['web/main.js', 'web/style.css', 'assets/winter.wav']) {
    expect(html).toContain('"/games/newyear27/' + file + '"')
  }
})

it('完整倒数后庆祝, 结束可重开', () => {
  expect([0, 999, 1000, 9999, 10000, 15499, 15500].map(phaseAt)).toEqual([
    10,
    10,
    9,
    1,
    '2027',
    '2027',
    '',
  ])
})
it('雪球不命中自己, 重叠选最近, 空地允许落空', () => {
  const points = [0, 10, 13].map((x) => ({ x, y: 0, radius: 6 }))
  expect([0, 8, 12, 30].map((x) => findTarget(points, 0, { x, y: 0 }))).toEqual(
    [-1, 1, 2, -1],
  )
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

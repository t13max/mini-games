import { readFileSync } from 'node:fs'
import manifest from '../manifest.js'
import { it, expect } from 'vitest'
import { phaseAt, STORIES } from '../core/party.js'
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

it('归队后完整倒数, 六人各许一次愿后停在合照', () => {
  expect(
    [0, 2999, 3000, 4000, 5999, 6000, 7799, 7800, 16799, 16800, 60000].map(
      (t) => phaseAt(t, 6),
    ),
  ).toEqual([
    'gather',
    'gather',
    3,
    2,
    1,
    'wish0',
    'wish0',
    'wish1',
    'wish5',
    'photo',
    'photo',
  ])
})
it('融合事故由兽兽开场, 熊医生接话', () => {
  expect(
    STORIES.find((story) => story[0][0] === 'shoushou').slice(0, 2),
  ).toEqual([
    ['shoushou', '又炸了!'],
    ['doctor', '医疗箱来了!'],
  ])
})

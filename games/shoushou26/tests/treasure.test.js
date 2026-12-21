import { expect, test } from 'vitest'
import { existsSync } from 'node:fs'
import cast from '../config/actors.json'
import { createTreasure } from '../core/treasure.js'

test('所有角色都有独立图片、布局和交互', () => {
  expect(new Set(cast.map((a) => a.id)).size).toBe(cast.length)
  for (const actor of cast) {
    expect(
      existsSync(
        new URL('../assets/actors/' + actor.id + '.webp', import.meta.url),
      ),
    ).toBe(true)
    for (const layout of [actor.wide, actor.tall]) {
      expect(layout).toHaveLength(3)
      expect(layout.every(Number.isFinite)).toBe(true)
    }
    if (actor.action) expect(['openGift', 'makeWish']).toContain(actor.action)
    else expect(actor.lines.length).toBeGreaterThan(0)
    if (actor.effect) expect(['heal', 'ember']).toContain(actor.effect)
  }
})
test('八颗星只可各收集一次，场景道具不影响进度', () => {
  const progress = createTreasure(cast)
  expect(progress.total).toBe(8)
  expect(progress.collect('cake')).toBe(false)
  expect(progress.collect('gift')).toBe(false)
  for (const id of progress.missing) {
    expect(progress.complete).toBe(false)
    expect(progress.collect(id)).toBe(true)
    expect(progress.collect(id)).toBe(false)
  }
  expect(progress.found).toBe(8)
  expect(progress.complete).toBe(true)
  expect(progress.missing).toEqual([])
})

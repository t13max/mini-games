import { expect, test } from 'vitest'
import {
  fresh,
  collect,
  sellItems,
  sell,
  buy,
  refreshMarket,
  combine,
  distribution,
  item,
  perfect,
  recipes,
  names,
  matches,
  tradeIn,
  count,
  restore,
} from '../core/index.js'
test('双五评级和三白板加成', () => {
  const a = item('远归之蝶', 5, 5, '电表倒转2'),
    b = item('远归之蝶', 5, 5)
  const rows = distribution([a, b, b, b, b])
  const sum = (f) => rows.filter((r) => f(r.x)).reduce((s, r) => s + r.p, 0)
  expect(sum(() => true)).toBeCloseTo(1)
  expect(sum(perfect)).toBeCloseTo(0.9)
  expect(sum((x) => x.t[0])).toBeCloseTo(0.8)
})
test('主体只用一次，材料消耗，存档恢复后唯一编号继续增长', () => {
  const g = fresh(),
    [a, b] = g.bag,
    m = g.bag.at(-2)
  expect(() => combine(g, [a, a])).toThrow()
  const child = combine(g, [a, b, m])
  expect(g.bag[0]).toBe(child)
  expect(g.bag).not.toContain(m)
  expect(() => combine(g, [a, child])).toThrow()
  expect(collect(restore(JSON.parse(JSON.stringify(g)))).id).toBeGreaterThan(
    child.id,
  )
})
test('零资金捕捉、回收、购买与刷新', () => {
  const g = fresh()
  g.cash = 0
  g.bag = []
  const x = collect(g)
  expect(sellItems(g, [x])).toBeGreaterThanOrEqual(5000)
  expect(() => sellItems(g, [x])).toThrow()
  g.cash = 5e6
  refreshMarket(g)
  const offer = g.shop[0],
    before = g.cash
  buy(g, offer)
  expect(g.cash).toBe(before - offer.price)
  expect(g.bag).toContain(offer)
  expect(sell(offer)).toBeLessThan(offer.price)
})
test('全部图鉴及精准交付，零次可以交，不能重复领奖', () => {
  expect(names).toHaveLength(59)
  for (const o of names.flatMap(recipes)) {
    expect([3, 4]).toContain(count(o))
    expect(matches(item(o.n, 5, 5, ...o.t), o)).toBe(true)
    expect(matches(item(o.n, 5, 4, ...o.t), o)).toBe(false)
  }
  const g = fresh(),
    o = g.orders[0],
    x = Object.assign(collect(g), item(o.n, 5, 5, ...o.t), { used: true })
  const before = g.cash
  tradeIn(g, 0, x)
  expect(g.cash).toBe(before + o.reward)
  expect(() => tradeIn(g, 0, x)).toThrow()
})

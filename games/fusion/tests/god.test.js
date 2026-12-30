import { expect, test } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  item,
  distribution,
  draw,
  count,
  perfect,
  combine,
  formatProbability,
  createGodGame,
  grantItems,
  inventory,
  previewGod,
  fuseGod,
  restoreGodGame,
} from '../core/index.js'

test('种类和通用词条各自显示二比一, 实际只抽多数项, 评级仍随机', () => {
  const red = () => item('红龙', 5, 5, '电表倒转2')
  const other = item('远归之蝶', 5, 5, '天性乐观5')
  const set = [other, red(), red()]
  const rows = distribution(set)
  const sum = (key, match) => rows.filter(({ x }) => match(x)).reduce((s, row) => s + row[key], 0)
  for (const match of [(x) => x.n === '红龙', (x) => x.t[0] === '电表倒转2']) {
    expect(formatProbability(sum('p', match))).toBe('66.7%')
    expect(sum('drawWeight', match)).toBeCloseTo(1)
  }
  expect(sum('drawWeight', perfect)).toBeCloseTo(0.9)
  expect(
    rows.every(({ x, drawWeight }) => !drawWeight || (x.n === '红龙' && x.t[0] === '电表倒转2')),
  ).toBe(true)
  const g = { bag: set, serial: 0 }
  expect(combine(g, set)).toMatchObject({ n: '红龙', t: ['电表倒转2', '', '', ''] })
  expect(
    draw([
      { x: 1, p: 1, drawWeight: 0 },
      { x: 2, p: 0, drawWeight: 1 },
    ]),
  ).toBe(2)
  for (const recipe of [
    [red(), other],
    [red(), other, red(), red()],
    [red(), other, red(), other],
    [red(), other, item('活性凝胶', 5, 5, '活力四射5')],
  ])
    expect(distribution(recipe).every((row) => row.p === row.drawWeight)).toBe(true)
  expect(
    distribution(set, { shouldGuarantee: false }).every((row) => row.p === row.drawWeight),
  ).toBe(true)
})

test('批量领取, 预览不消耗, 实际消耗及统计, 无效配方不写入', () => {
  const g = createGodGame()
  const [a, b] = grantItems(g, 'blank', { name: '红龙', amount: 2 })
  const junk = grantItems(g, 'junk', { amount: 100 })
  expect(junk.every((x) => perfect(x) && !count(x) && x.t.filter(Boolean).length === 1)).toBe(true)
  const [m] = grantItems(g, 'material', { name: '狼' })
  const [gold] = grantItems(g, 'gold', { name: '红龙', trait: '神枪手' })
  expect(gold.t[1]).toBe('神枪手')
  const before = structuredClone(g)
  expect(previewGod(g, [a, b, m]).get('月色突袭')).toBeCloseTo(0.5)
  expect(() => grantItems(g, 'gold', { name: '红龙', trait: '月亮钻石' })).toThrow()
  expect(() => grantItems(g, 'blank', { amount: 0 })).toThrow()
  expect(() => previewGod(g, [a, a])).toThrow()
  expect(() => fuseGod(g, [a, b, m, m])).toThrow()
  expect(g).toEqual(before)
  const x = fuseGod(g, [a, junk[0], m])
  expect(x.id).toBe(105)
  expect(g.bag).not.toContain(m)
  expect(inventory(g, '0')).toEqual([a, junk[0]])
  expect(() => fuseGod(g, [a, b])).toThrow()
  expect(g.stats).toMatchObject({ fusions: 1, blanks: 1, junk: 1, extras: 1 })
  expect(() => restoreGodGame({ ...g, serial: 1 })).toThrow()
})

test('真实命令行双语切换, 空行重复, 独立读档, 重置与普通模式隔离', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fusion-test-'))
  const run = (args, input) =>
    execFileSync(process.execPath, ['platform/cli/index.js', 'fusion', ...args], {
      encoding: 'utf8',
      input: input + '\n',
      env: { ...process.env, MINI_GAMES_HOME: dir },
    })
  const normal = join(dir, 'fusion.json')
  const god = join(dir, 'fusion-god.json')
  try {
    expect(run(['play'], 'lang zh\n0')).toContain('1 Bag')
    const original = readFileSync(normal, 'utf8')
    expect(run(['god'], 'q')).toBe('Fusion | God Mode\n> ')
    expect(run(['god'], 'h\nq')).toContain('g/gold/单金')
    const output = run(
      ['god'],
      'g 8 4\ngold 1 天性乐观5\n单金 红龙 4\np 1 2 3\nf 1 2 3\n\nb 2\n\nz 2\nm 狼\ni 0\ns\nr off\nlang zh\n统计\nq',
    )
    expect(output).toContain('66.7% guarantee on')
    expect(output).toContain('红龙 66.7%')
    expect(output).toContain('Fused #4 红龙')
    expect(output).toContain('Fusions 1')
    expect(output).toContain('融合 1')
    const saved = JSON.parse(readFileSync(god, 'utf8'))
    expect(saved.serial).toBe(11)
    expect(saved.bag).toHaveLength(10)
    expect(saved.shouldGuarantee).toBe(false)
    expect(run(['god'], 'reset\nn\ns\n退出')).toContain('背包 10 | 66.7%模拟保底 关')
    expect(run(['god'], '语言 英文\nreset\nRESET\ns\nquit')).toContain('Fusions 0')
    expect(JSON.parse(readFileSync(god, 'utf8')).bag).toEqual([])
    const selected = run(['god'], 'b HL 2\ng hl\nsqs\nm l\nm gyfdd\n14\ng\n红龙\n9\nz 2\ng hl\n\nq')
    expect(selected).toContain('Choose gold trait')
    expect(selected).toContain('9 神枪手 sqs')
    expect(selected).toContain('13 工业风吊灯')
    expect(selected).toContain('14 工业风地灯')
    const before = readFileSync(god, 'utf8')
    expect(
      JSON.parse(before)
        .bag.map((x) => x.n)
        .slice(0, 6),
    ).toEqual(['红龙', '红龙', '红龙', '狼', '工业风地灯', '红龙'])
    expect(JSON.parse(before).serial).toBe(8)
    expect(run(['god'], 'i hl sqs 1\nq')).toContain('Total 2 items')
    expect(run(['god'], 'i 55 z\nq')).toContain('Total 2 items')
    const cancelled = run(['god'], 'f 1 3 4\nn\nq')
    expect(cancelled).toContain('Parent #1 红龙')
    expect(cancelled).toContain('Extra #4 狼')
    expect(cancelled).toContain('Cancelled')
    expect(readFileSync(god, 'utf8')).toBe(before)
    expect(run(['god', '--lang', 'zh'], '融合 1 3 4\ny\n退出')).toContain('融合产物 #9 红龙')
    expect(readFileSync(normal, 'utf8')).toBe(original)
  } finally {
    for (const file of [normal, god]) if (existsSync(file)) unlinkSync(file)
    rmdirSync(dir)
  }
}, 20000)

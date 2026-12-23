import {expect, it} from 'vitest'
import {readdirSync, readFileSync} from 'node:fs'
import {UnitManager} from '../gameplay/unit/UnitManager.ts'
import {RandomUtils} from '../framework/random/RandomUtils.ts'
import starters from '../mods/vanilla/tables/StarterUnitTemplate.json'

it('原版配置表可解析且各表 Id 唯一', () => {
    const dir = new URL('../mods/vanilla/tables/', import.meta.url)
    const files = readdirSync(dir).filter(name => name.endsWith('Template.json'))
    expect(files).toHaveLength(35)
    for (const file of files) {
        const rows: {Id: number}[] = JSON.parse(readFileSync(new URL(file, dir), 'utf8').replace(/^\uFEFF/, ''))
        expect(
            rows.every(row => Number.isSafeInteger(row.Id)),
            file
        ).toBe(true)
        expect(new Set(rows.map(row => row.Id)).size, file).toBe(rows.length)
    }
})

it('原版开局候选顺序, 单位和技能对应正确', () => {
    const catalog = UnitManager.inst().createCatalog()
    expect(catalog.units).toHaveLength(48)
    expect(catalog.starters.map(unit => unit.id)).toEqual([
        1001, 1002, 1009, 1010, 1017, 1018, 1025, 1033, 1034, 1035, 1040
    ])
    expect(catalog.starters[0]?.skills.map(skill => skill.id)).toEqual([10011, 10012, 10013])
})

it('拒绝重复配置和失效引用', () => {
    expect(() => UnitManager.inst().createCatalog(undefined, [], starters)).toThrow('技能 10011')
    expect(() => UnitManager.inst().createCatalog(undefined, undefined, [...starters, ...starters])).toThrow('重复')
    expect(() =>
        UnitManager.inst().createCatalog(
            undefined,
            undefined,
            starters.map(row => ({...row, UnitId: -1}))
        )
    ).toThrow('单位 -1')
})

// 直接运行原版 RandomUtils.cs 的独立序列取得, 依次调用 Next, Next, NextDouble, Next.
it.each([
    [0, 22, 3, 0.5390231623635673, 222099778],
    [42, 26, -1, 0.4481155041236068, 900685482],
    [-1, 6, 6, 0.14009741364555928, 511516810]
])('种子 %i 与 C# 结果和恢复位置一致', (seed, first, second, fraction, last) => {
    const rng = new RandomUtils(seed)
    expect(rng.next(100)).toBe(first)
    expect(rng.next(-10, 10)).toBe(second)
    expect(rng.nextDouble()).toBe(fraction)
    expect(rng.next(1073741825)).toBe(last)
    expect(rng.count).toBe(5)
    expect(new RandomUtils(seed, 4).next(1073741825)).toBe(last)
})

it('拒绝非法区间且不消耗随机数', () => {
    const rng = new RandomUtils(1)
    expect(() => rng.next(0)).toThrow(RangeError)
    expect(() => rng.next(2, 2)).toThrow(RangeError)
    expect(rng.count).toBe(0)
})

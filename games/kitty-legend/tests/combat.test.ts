import {battles} from '../tools/battles/index.ts'
import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {TickManager} from '../framework/tick/TickManager.ts'
import {CombatManager} from '../gameplay/combat/CombatManager.ts'
import {expect, it} from 'vitest'
import {runCombat} from '../gameplay/combat/scenario/CombatFactory.ts'
import type {ProjectileTracks} from '../gameplay/combat/projectile/ProjectileModule.ts'
import ranged from '../tools/battles/ranged.json'
import ult from '../tools/battles/ult.json'
import marks from '../tools/battles/marks.json'
import duel from '../tools/battles/duel.json'

it.each(Object.entries(battles))('试战阵容 %s 使用相同种子时完整战报一致', (_name, request) => {
    const first = runCombat(structuredClone(request))
    expect(first.TickCount).toBeGreaterThan(0)
    expect(runCombat(structuredClone(request))).toEqual(first)
})

it('拒绝无效养成参数和单位', () => {
    for (const change of [
        {Stage: 3},
        {Constellation: -1},
        {Constellation: 7},
        {Constellation: 1.5},
        {EquipPresetIds: [101]},
        {EquipPresetIds: [10001, 10007]},
        {AccessoryTemplateIds: [101]},
        {AccessoryTemplateIds: [10001, 10002, 10003]},
        {TemplateId: -1}
    ]) {
        expect(() => runCombat({...duel, Units: [{...duel.Units[0], ...change}, duel.Units[1]]})).toThrow()
    }
})

it('按阵营校验阵型上限, 双方都必须有单位', () => {
    const [knight, minion] = duel.Units
    expect(() => runCombat({...duel, Units: [knight, knight]})).toThrow('双方')
    expect(() => runCombat({...duel, Units: [knight, ...Array(6).fill(minion)]})).toThrow('阵型上限')
})

it('逐帧回放轨迹与战报发射, 命中时间和位置一致', () => {
    const tracks: ProjectileTracks = new Map()
    const result = runCombat(ranged, undefined, tracks)
    expect(result).toEqual(runCombat(ranged))
    const launches = result.Report.Entries.filter(e => e.EventType === 14)
    expect(tracks.size).toBe(39)
    for (const launch of launches) {
        const path = tracks.get(launch.ProjectileId)!
        expect(path[0]).toEqual(launch.Position)
        const hit = result.Report.Entries.find(e => e.EventType === 15 && e.ProjectileId === launch.ProjectileId)
        if (hit) {
            expect(path.length).toBe(hit.Tick - launch.Tick + 1)
            expect(path.at(-1)).toEqual(hit.Position)
        }
    }
})

it('印记回放按效果序号显示真实层数, 不改变结算', () => {
    const stacks = new Map<number, {buffId: number; count: number}>()
    const result = runCombat(marks, undefined, undefined, stacks)
    expect(result).toEqual(runCombat(marks))
    expect([...stacks.values()]).toContainEqual({buffId: 102512, count: 5})
    expect([...stacks.values()]).toContainEqual({buffId: 103412, count: 3})
    for (const sequence of stacks.keys()) expect(result.Report.Entries[sequence - 1]?.EventType).toBe(13)
})

it('满能量优先施放大招, 起手扣能量, 只在普攻完成时获得攻击能量', () => {
    const {Entries} = runCombat(ult).Report
    const casts = Entries.filter(e => e.EventType === 12 && [10402, 10102, 10252].includes(e.SkillId))
    expect(casts.map(e => e.Tick)).toEqual([214, 260, 416, 458, 480, 665])
    for (const cast of casts) {
        expect(Entries[cast.Sequence]).toMatchObject({
            Tick: cast.Tick,
            EventType: 2,
            SourceUnitId: cast.SourceUnitId,
            AttributeKey: 20,
            OldValue: 1000,
            NewValue: 0
        })
        expect(
            Entries.some(
                e => e.ActionId === cast.ActionId && e.AttributeKey === 20 && e.SourceUnitId === cast.SourceUnitId
            )
        ).toBe(false)
    }
})

it('准备战斗后等待启动, 分帧消费事件与同步执行产生相同的战报', () => {
    const ticks = TickManager.inst()
    const manager = CombatManager.inst()
    manager.initialize()
    const request = manager.prepareScenarioCombat(duel)
    ticks.update(1 / 30)
    expect(manager.getCombatFrame(request).Tick).toBe(0)
    manager.startPreparedCombat(request.CombatId)
    const first = manager.getCombatEvents({...request, AfterSequence: 0})
    const expected = runCombat(duel)
    for (let i = 0; i < expected.TickCount; i++) ticks.update(1 / 30)
    expect(manager.getCombatFrame(request).Finished).toBe(true)
    const rest = manager.getCombatEvents({...request, AfterSequence: first.LastSequence})
    expect([...first.Entries, ...rest.Entries]).toEqual(expected.Report.Entries)
    expect(manager.getCombatReport(request)).toEqual(expected.Report)
    manager.stopCombat(request)
    expect(() => manager.getCombatFrame(request)).toThrow('战斗不存在')
    manager.shutdown()
})

it('直线弹道多次命中和固定领域触发', () => {
    const zone = {
        ...getVanillaTables().ImpactTemplate.find(row => row.Id === 100111)!,
        Id: 990001,
        Impact: 12,
        Param1: 100111,
        Param2: 70,
        Param3: 25,
        Param4: 0,
        Param5: 300
    }
    const result = runCombat(
        {...ranged, MaxDuration: 6},
        {
            ...getVanillaTables(),
            ImpactTemplate: [...getVanillaTables().ImpactTemplate, zone],
            SkillTemplate: getVanillaTables().SkillTemplate.map(row =>
                row.Id === 10011 ? {...row, Impacts: [zone.Id]} : row
            ),
            ProjectileTemplate: getVanillaTables().ProjectileTemplate.map(row => ({
                ...row,
                Type: 1,
                Count: 2,
                Radius: 0.65
            }))
        }
    )
    const events = result.Report.Entries
    expect(events.some(e => e.ImpactId === zone.Id)).toBe(true)
    const hits = events.filter(e => e.EventType === 15)
    expect(new Set(hits.map(e => e.ProjectileId)).size).toBeLessThan(hits.length)
})

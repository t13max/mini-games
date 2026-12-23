import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {TickManager} from '../framework/tick/TickManager.ts'
import {CombatManager} from '../gameplay/combat/CombatManager.ts'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {expect, it} from 'vitest'
import {runCombat} from '../gameplay/combat/CombatFactory.ts'
import type {ProjectileTracks} from '../gameplay/combat/ProjectileModule.ts'
import ranged from '../tools/battles/ranged.json'
import presets from '../mods/vanilla/tables/EquipPresetTemplate.json'
import accessories from '../mods/vanilla/tables/AccessoryTemplate.json'
import skills from '../mods/vanilla/tables/SkillTemplate.json'
import templates from '../mods/vanilla/tables/UnitTemplate.json'
import ult from '../tools/battles/ult.json'
import marks from '../tools/battles/marks.json'
import duel from '../tools/battles/duel.json'

// 原版 Cli.dll combat run <文件> --json 的完整请求和输出, 包括每一帧位置采样.
const samples: {name: string; request: unknown; result: unknown}[] = [
    'duels',
    'modes',
    'teams',
    'melee',
    'ranged',
    'buffs',
    'periodic',
    'ultimate',
    'guards',
    'execute',
    'revive',
    'stage-one',
    'mixed',
    'passive',
    'equipment'
].flatMap(group => {
    const file = new URL('./fixtures/csharp-' + group + '.json.gz', import.meta.url)
    return JSON.parse(gunzipSync(readFileSync(file)).toString())
})

function singlePrecision(data: unknown) {
    // C# 输出的是可还原 float 的最短十进制, JS 读取时默认为 double.
    return JSON.parse(JSON.stringify(data, (_, value) => (typeof value === 'number' ? Math.fround(value) : value)))
}

it.each(samples)('独立战斗 $name 与 C# 战报逐项一致', ({request, result}) => {
    expect(singlePrecision(runCombat(request))).toEqual(singlePrecision(result))
})

it('示例保持默认追击阵容, 拒绝无效养成参数和单位', () => {
    expect(duel).toEqual(samples.find(x => x.name === 'chase')?.request)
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

it('原版战报覆盖所有单位模板的初始普攻', () => {
    const tested = new Set<number>()
    for (const {result} of samples) {
        const {Units, Entries} = (result as ReturnType<typeof runCombat>).Report
        for (const unit of Units) {
            if (Entries.some(e => e.EventType === 18 && e.SourceUnitId === unit.UnitId)) tested.add(unit.UnitTemplateId)
        }
    }
    expect(tested).toEqual(new Set(templates.map(u => u.Id)))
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

it('已接入的一阶大招均有实际释放的原版战报', () => {
    const tested = new Set<number>()
    const ids = new Set(skills.filter(skill => skill.Type === 2).map(skill => skill.Id))
    for (const {result} of samples) {
        const {Units, Entries} = (result as ReturnType<typeof runCombat>).Report
        for (const entry of Entries) {
            if (entry.EventType !== 18 || !ids.has(entry.SkillId)) continue
            tested.add(Units.find(u => u.UnitId === entry.SourceUnitId)!.UnitTemplateId)
        }
    }
    const heroes = templates.filter(unit => unit.Skills.some(id => ids.has(id))).map(unit => unit.Id)
    expect(heroes).toHaveLength(47)
    expect([...tested].sort((a, b) => a - b)).toEqual(heroes.sort((a, b) => a - b))
})

it('47 名英雄的二阶被动均在原版开场战报中生效', () => {
    const ids = new Set(skills.filter(skill => skill.Type === 3).map(skill => skill.Id))
    const tested = new Set<number>()
    for (const {result} of samples) {
        for (const event of (result as ReturnType<typeof runCombat>).Report.Entries) {
            if (event.Tick === 0 && event.EventType === 18 && ids.has(event.SkillId)) tested.add(event.SkillId)
        }
    }
    expect(ids.size).toBe(47)
    expect(tested).toEqual(ids)
})

it('星座等级, 装备预设和饰品都有 C# 战报覆盖', () => {
    const units = samples.flatMap(({request}) => (request as typeof duel).Units)
    expect(new Set(units.map(unit => unit.Constellation))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6]))
    expect(new Set(units.flatMap(unit => unit.EquipPresetIds))).toEqual(new Set(presets.map(row => row.Id)))
    expect(new Set(units.flatMap(unit => unit.AccessoryTemplateIds))).toEqual(new Set(accessories.map(row => row.Id)))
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

it('直线弹道多次命中和固定领域与原版自定义配置战报一致', () => {
    const expected = JSON.parse(
        gunzipSync(readFileSync(new URL('./fixtures/csharp-modules.json.gz', import.meta.url))).toString()
    )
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
    expect(singlePrecision(result)).toEqual(singlePrecision(expected))
})

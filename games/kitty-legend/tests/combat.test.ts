import {isEnergyVisible} from '../web/ui/combat/combatDisplay.ts'
import {CombatSession} from '../web/ui/combat/CombatSession.ts'
import {GameEventBus, OnCombatCreatedEvent, CombatEvents} from '../gameplay/mod/ModApi.ts'
import {createCombatContext} from '../gameplay/combat/scenario/CombatFactory.ts'
import {battles} from '../assets/battles/index.ts'
import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {TickManager} from '../framework/tick/TickManager.ts'
import {CombatManager} from '../gameplay/combat/CombatManager.ts'
import {expect, it} from 'vitest'
import {runCombat} from '../gameplay/combat/scenario/CombatFactory.ts'
import type {ProjectileTracks} from '../gameplay/combat/projectile/ProjectileModule.ts'
import ranged from '../assets/battles/ranged.json'
import ult from '../assets/battles/ult.json'
import marks from '../assets/battles/marks.json'
import duel from '../assets/battles/duel.json'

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
    // 专注提高承伤后需要更耐打的对手才能观察到满层.
    const request = {...marks, Units: marks.Units.map(unit => (unit.FactionId === 2 ? {...unit, Level: 5} : unit))}
    const result = runCombat(request, undefined, undefined, stacks)
    expect(result).toEqual(runCombat(request))
    expect([...stacks.values()]).toContainEqual({buffId: 102512, count: 5})
    expect([...stacks.values()]).toContainEqual({buffId: 103412, count: 3})
    for (const sequence of stacks.keys()) expect(result.Report.Entries[sequence - 1]?.EventType).toBe(13)
})

it('大招归零时隐藏蓝条, 施法期间回能在提示结束后显示', () => {
    const unit = {hasUltimate: true, energy: 0, until: 3.6}
    expect(isEnergyVisible(unit, 3.6)).toBe(false)
    unit.energy = 100
    expect(isEnergyVisible(unit, 2.1)).toBe(false)
    expect(isEnergyVisible(unit, 3.6)).toBe(true)
})

it('满能量优先施放大招, 起手扣能量, 只在普攻完成时获得攻击能量', () => {
    const {Entries} = runCombat(ult).Report
    const casts = Entries.filter(e => e.EventType === 12 && [10402, 10102, 10252].includes(e.SkillId))
    expect(casts.map(e => e.Tick)).toEqual([214, 260, 416, 478, 506])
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
    const request = manager.prepareCombat(duel)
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

it('实时表现独立消费通知, 暂停和跳过不改变结果, 回放不创建战斗', () => {
    const expected = CombatManager.inst().runToEnd(ranged)
    const starts: number[] = []
    const unregister = GameEventBus.inst().register(OnCombatCreatedEvent, ({context}) => {
        expect(context.prepared).toBe(false)
        context.combatEventBus.register(CombatEvents.OnCombatStartedEvent, () => starts.push(context.id))
    })
    try {
        const tracks: ProjectileTracks = new Map()
        const context = createCombatContext(ranged, undefined, tracks)
        const session = new CombatSession({context, tracks, stacks: new Map()})
        expect(context.tickCount).toBe(0)
        expect(session.units.length).toBeGreaterThan(0)
        session.start()
        session.advance(1 / 30)
        expect(context.tickCount).toBe(1)
        session.advance(0)
        expect(context.tickCount).toBe(1)
        const events = session.drain(1)
        expect(session.drain(1)).toEqual([])
        session.advance(0, true)
        expect([...events, ...session.drain(Infinity)]).toEqual(expected.Report.Entries)
        expect(session.result).toEqual(expected)
        session.dispose()
        const replay = new CombatSession({result: expected, tracks, stacks: new Map()})
        expect(replay.drain(Infinity)).toEqual(expected.Report.Entries)
        replay.dispose()
        expect(starts).toEqual([context.id])
    } finally {
        unregister()
    }
})

it('不记录战报事件时实时窗口依然可接收战斗通知', () => {
    const context = createCombatContext(duel)
    context.report.add = () => {}
    const session = new CombatSession({context, tracks: new Map(), stacks: new Map()})
    session.start()
    session.advance(0, true)
    expect(session.result!.Report.Entries).toEqual([])
    expect(session.drain(Infinity)).toEqual(runCombat(duel).Report.Entries)
    session.dispose()
})

it('关闭自动后等待手动大招, 同一帧只接受一次, 回放保留实际施法', () => {
    const context = createCombatContext(ult)
    const session = new CombatSession({context, tracks: new Map(), stacks: new Map()})
    session.start()
    const team = context.roster
    const hero = context.units[1]!
    expect(team.isAutoUltimate).toBe(true)
    team.setAutoUltimate(false)
    expect(team.requestUltimate(hero.id)).toBe(false)
    for (let i = 0; i < 213; i++) session.advance(1 / 30)
    const skillId = hero.ultimate!.skill.Id
    expect(
        session.drain(213).some(e => e.EventType === 12 && e.SkillId === skillId && e.SourceUnitId === hero.id)
    ).toBe(false)
    expect(team.canRequestUltimate(hero.id)).toBe(true)
    expect(team.requestUltimate(hero.id)).toBe(true)
    expect(team.requestUltimate(hero.id)).toBe(false)
    for (let i = 0; i < 45; i++) session.advance(1 / 30)
    const casts = session
        .drain(258)
        .filter(e => e.EventType === 12 && e.SkillId === skillId && e.SourceUnitId === hero.id)
    expect(casts).toHaveLength(1)
    team.setAutoUltimate(true)
    session.advance(0, true)
    expect(session.result!.Report.Entries).toContainEqual(casts[0])
    session.dispose()
})

it('指定敌人可切换, 地面移动取消追击并按移速抵达后重新选敌', () => {
    const context = createCombatContext(ult)
    context.start()
    const team = context.roster
    const hero = context.units[0]!
    const enemies = team.getEnemies(hero)
    const step = () => context.tick(1 / 30)
    step()
    expect(team.directUnit(hero.id, hero.id)).toBe(false)
    expect(team.directUnit(enemies[0]!.id, hero.id)).toBe(false)
    expect(team.directUnit(hero.id, {X: NaN, Z: 0})).toBe(false)
    for (const enemy of [enemies[2]!, enemies[1]!]) {
        expect(team.directUnit(hero.id, enemy.id)).toBe(true)
        step()
        expect(hero.targetId).toBe(enemy.id)
    }
    const start = hero.pos
    const point = {X: Math.fround(start.X + 1), Z: start.Z}
    expect(team.directUnit(hero.id, point)).toBe(true)
    step()
    expect(hero.targetId).toBe(0)
    expect(hero.pos.X).toBeGreaterThan(start.X)
    expect(hero.pos.X).toBeLessThan(point.X)
    for (let i = 0; i < 90 && hero.pos.X !== point.X; i++) step()
    expect(hero.pos).toMatchObject(point)
    step()
    expect(hero.targetId).toBe(team.getNearestEnemy(hero)!.id)
    context.stop()
})

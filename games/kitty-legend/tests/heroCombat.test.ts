import {expect, it} from 'vitest'
import {createCombatContext, runCombat} from '../gameplay/combat/scenario/CombatFactory.ts'
import {CombatSession} from '../web/ui/combat/CombatSession.ts'
import {isEnergyVisible} from '../web/ui/combat/combatDisplay.ts'
import {AttrKey} from '../gameplay/combat/unit/attr/AttrKey.ts'
import {CombatReportEventType as EventType} from '../gameplay/combat/report/CombatReportEventType.ts'
import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import duel from '../assets/battles/duel.json'

const TABLES = getVanillaTables()

it.each([1, 2])('玩具士兵阶段 %i 的礼物盒只在觉醒且己方小兵死亡时治疗', stage => {
    const {Entries, Units} = runCombat({...duel, Units: [fighter(1029, 1, stage), fighter(1001, 2, 0, 40)]}).Report
    const owner = Units[0]!
    const firstWave = Entries.filter(e => e.Tick === 285 && e.EventType === EventType.UnitSpawned)
    expect(firstWave).toHaveLength(4)
    for (const arrival of firstWave) {
        const deaths = Entries.filter(
            e => e.EventType === EventType.UnitDied && e.TargetUnitId === arrival.TargetUnitId
        )
        expect(deaths.map(e => e.Tick)).toEqual([465])
    }
    const gifts = Entries.filter(
        e => e.Tick === 465 && e.EventType === EventType.Heal && e.TargetUnitId === owner.UnitId
    )
    expect(gifts).toHaveLength(stage === 2 ? 4 : 0)
    if (stage === 2) expect(gifts[0]!.Value).toBeCloseTo(owner.InitialHpLimit * 0.08, 2)
})

it('参与击杀后才获得限时攻速', () => {
    const {Entries} = teamBattle(1021)
    const effects = Entries.filter(e => e.BuffId === 102132)
    const kill = Entries.find(e => e.EventType === EventType.UnitDied)!
    expect(effects[0]!.Tick).toBe(kill.Tick)
    expect(effects[1]!.EventType).toBe(EventType.BuffRemoved)
    expect(effects[1]!.Time - effects[0]!.Time).toBeCloseTo(5, 1)
})

it('吞噬按阵亡目标结算生命上限成长', () => {
    const {Entries, Units} = teamBattle(1007)
    const gain = Entries.find(
        e => e.TargetUnitId === Units[0]!.UnitId && e.AttributeKey === AttrKey.HpLimit && e.Value > 0
    )!
    expect(Entries.some(e => e.Tick === gain.Tick && e.ImpactId === 100732)).toBe(true)
})

it('不朽巨像按实际增加的生命上限治疗', () => {
    const {Entries, Units} = teamBattle(1002)
    const events = Entries.filter(e => e.SourceUnitId === Units[0]!.UnitId && e.SkillId === 10022)
    const increase = events.find(e => e.AttributeKey === AttrKey.HpLimit && e.Value > 0)!
    expect(events.find(e => e.EventType === EventType.Heal && e.Tick === increase.Tick)!.Value).toBeCloseTo(
        increase.Value,
        2
    )
})

function fighter(TemplateId: number, FactionId = 1, Stage = 2, Level = 30) {
    return {...duel.Units[0]!, TemplateId, FactionId, Stage, Level}
}

function teamBattle(id: number, stage = 2) {
    return runCombat({
        ...duel,
        Units: [
            fighter(id, 1, stage),
            fighter(1001),
            fighter(1002),
            fighter(1001, 2, 0),
            fighter(1003, 2, 0),
            fighter(1005, 2, 0)
        ]
    }).Report
}

it.each([0, 1, 2])('玩具士兵阶段 %i 只有已解锁大招才展示能量和自动施法', stage => {
    const {Units, Entries} = runCombat({...duel, Units: [fighter(1029, 1, stage), fighter(1001, 2, 0, 40)]}).Report
    const full = Entries.find(
        e => e.TargetUnitId === Units[0]!.UnitId && e.AttributeKey === AttrKey.Energy && e.NewValue === 1000
    )!
    expect(full.Tick).toBe(242)
    expect(isEnergyVisible({hasUltimate: Units[0]!.HasUltimate, energy: full.NewValue, until: 0}, full.Time)).toBe(
        stage > 0
    )
    const cast = Entries.find(e => e.SkillId === 10292 && e.EventType === EventType.SkillCast)
    expect(cast?.Tick).toBe(stage > 0 ? 272 : undefined)
})

it('手动满蓝预输入只生效一次, 实时和回放在同一帧展示四名玩具小兵', () => {
    const request = {...duel, Units: [fighter(1029, 1, 1), fighter(1001, 2, 0, 40)]}
    const context = createCombatContext(request)
    const live = new CombatSession({context, tracks: new Map(), stacks: new Map()})
    const replay = new CombatSession({result: runCombat(request), tracks: new Map(), stacks: new Map()})
    try {
        live.start()
        context.roster.setAutoUltimate(false)
        const id = live.units[0]!.UnitId
        for (let tick = 1; tick <= 300; tick++) {
            live.advance(1 / 30)
            if (tick === 250) {
                expect(context.roster.requestUltimate(id)).toBe(true)
                expect(context.roster.requestUltimate(id)).toBe(false)
            }
        }
        for (const session of [live, replay]) {
            const entries = session.drain(300)
            const arrivals = entries.filter(e => e.EventType === EventType.UnitSpawned)
            expect(new Set(arrivals.map(e => e.TargetUnitId)).size).toBe(4)
            for (const event of arrivals) {
                const soldier = session.units.find(u => u.UnitId === event.TargetUnitId)!
                expect(soldier).toMatchObject({UnitTemplateId: 9001, IsSummon: true, HasUltimate: false})
                expect(session.presentation(soldier)).toEqual({modelId: 1029, name: '玩具小兵', spawnTick: 285})
                expect(session.track(soldier.UnitId).length).toBeGreaterThan(0)
            }
        }
    } finally {
        live.dispose()
        replay.dispose()
    }
})

it.each([
    [1044, 104421, 8],
    [1030, 103021, 5]
] as const)('英雄 %i 的领域每秒结算一次且到期不重复', (id, impact, count) => {
    const {Entries} = teamBattle(id)
    const pulses = Entries.filter(e => e.ImpactId === impact && e.EventType === EventType.Impact)
    const first = pulses[0]!
    expect(pulses.filter(e => e.ActionId === first.ActionId).map(e => e.Tick - first.Tick)).toEqual(
        Array.from({length: count}, (_, i) => i * 30)
    )
    const hits = Entries.filter(
        e =>
            e.ActionId === first.ActionId &&
            e.Tick === first.Tick &&
            e.EventType === (id === 1044 ? EventType.Heal : EventType.Damage)
    )
    expect(new Set(hits.map(e => e.TargetUnitId)).size).toBe(3)
})

it('农夫位于首位时也为后续入场的全部友方挂种子', () => {
    const {Units, Entries} = teamBattle(1047)
    expect(
        Entries.filter(e => e.Tick === 0 && e.EventType === EventType.BuffAdded && e.BuffId === 104731).map(
            e => e.TargetUnitId
        )
    ).toEqual(Units.slice(0, 3).map(u => u.UnitId))
})

it.each([
    [1015, 101522],
    [1016, 101633],
    [1039, 103924],
    [1042, 104224],
    [1032, 103222]
] as const)('英雄 %i 进化后无需觉醒即可结算主动技能', (id, impact) => {
    const {Units, Entries} = teamBattle(id, 1)
    expect(
        Entries.some(e => e.SourceUnitId === Units[0]!.UnitId && e.SkillId === id * 10 + 2 && e.ImpactId === impact)
    ).toBe(true)
})

it.each([
    [1008, 25],
    [1042, 35]
] as const)('英雄 %i 按层数恢复固定能量', (id, energy) => {
    const {Units, Entries} = teamBattle(id)
    const gains = Entries.filter(
        e =>
            e.TargetUnitId === Units[0]!.UnitId &&
            e.SkillId === id * 10 + 2 &&
            e.AttributeKey === AttrKey.Energy &&
            e.Value > 0
    )
    expect(gains[0]!.Value).toBe(energy)
})

it('可动人偶全自动期间同一次攻击发射五枚子弹', () => {
    const shots = teamBattle(1026).Entries.filter(
        e => e.EventType === EventType.ProjectileLaunched && e.ProjectileTemplateId === 102622
    )
    expect(shots.filter(e => e.ActionId === shots[0]!.ActionId)).toHaveLength(5)
})

function scenario(id: number) {
    const hero = {
        ...duel.Units[0]!,
        TemplateId: id,
        Level: 30,
        Quality: id === 9001 ? 2 : 0,
        Stage: id === 9001 ? 0 : 2
    }
    // 死灵法师需要一名能阵亡的队友, 否则复活没有目标.
    const allies = id === 1035 ? [{...duel.Units[0]!, TemplateId: 1011}] : []
    return {...duel, Units: [hero, ...allies, {...duel.Units[0]!, Level: 60, Quality: 2, FactionId: 2}]}
}

it.each(TABLES.UnitTemplate)('$Id $Name 的全部技能均能释放并执行效果', unit => {
    const {Units, Entries} = runCombat(scenario(unit.Id)).Report
    for (const id of unit.Skills) {
        const events = Entries.filter(e => e.SourceUnitId === Units[0]!.UnitId && e.SkillId === id).map(
            e => e.EventType
        )
        expect(events, String(id)).toEqual(
            expect.arrayContaining([EventType.SkillCast, EventType.SkillReleased, EventType.Impact])
        )
    }
})

it('太空游侠逐箭叠印, 引爆后光剑替代弹道, 空印记不能再次引爆', () => {
    const stacks = new Map<number, {buffId: number; count: number}>()
    const req = scenario(1024)
    req.Units[1] = {...req.Units[0]!, TemplateId: 1001, FactionId: 2}
    const result = runCombat(req, undefined, undefined, stacks)
    expect(result).toEqual(runCombat(req))
    expect(
        [...stacks.values()]
            .filter(s => s.buffId === 102412)
            .map(s => s.count)
            .slice(0, 6)
    ).toEqual([1, 2, 3, 4, 5, 0])
    const events = result.Report.Entries.filter(e => e.SourceUnitId === result.Report.Units[0]!.UnitId)
    const start = events.find(e => e.BuffId === 102423 && e.EventType === EventType.BuffAdded)!
    const end = events.find(e => e.BuffId === 102423 && e.EventType === EventType.BuffRemoved)!
    const swings = events.filter(e => e.Tick > start.Tick && e.Tick < end.Tick)
    expect(swings.some(e => e.ImpactId === 102424)).toBe(true)
    expect(swings.some(e => e.EventType === EventType.ProjectileLaunched)).toBe(false)
    const second = events.find(e => e.Tick > end.Tick && e.ImpactId === 102423)!
    expect(events.some(e => e.ActionId === second.ActionId && e.ImpactId === 102421)).toBe(false)
})

it.each([
    [1025, 1.04],
    [1036, 1.15]
] as const)('%i 的易伤使第二次普攻实际伤害提高', (id, rate) => {
    const req = scenario(id)
    req.Units[1]!.TemplateId = 1002
    const {Entries, Units} = runCombat(req).Report
    const hits = Entries.filter(
        e =>
            e.SourceUnitId === Units[0]!.UnitId &&
            e.EventType === EventType.Damage &&
            e.SkillId === id * 10 + 1 &&
            !e.DotType
    )
    expect(hits[1]!.Value / hits[0]!.Value).toBeCloseTo(rate, 3)
})

it('魔法少女的第一颗星光弹命中主目标和两个不同的次目标', () => {
    const req = scenario(1038)
    req.Units.push({...req.Units[1]!}, {...req.Units[1]!})
    const {Entries} = runCombat(req).Report
    const first = Entries.find(e => e.EventType === EventType.ProjectileHit && e.SkillId === 10381)!
    const hits = Entries.filter(e => e.EventType === EventType.Damage && e.ActionId === first.ActionId)
    expect(hits[0]!.TargetUnitId).toBe(first.TargetUnitId)
    expect(new Set(hits.map(e => e.TargetUnitId)).size).toBe(3)
    for (const hit of hits.slice(1)) expect(hit.Value / hits[0]!.Value).toBeCloseTo(0.6, 3)
})

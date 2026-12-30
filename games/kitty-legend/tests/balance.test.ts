import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {SaveManager} from '../gameplay/save/SaveManager.ts'
import {PlayerManager} from '../gameplay/player/PlayerManager.ts'
import {InventoryManager} from '../gameplay/inventory/InventoryManager.ts'
import {DrawManager} from '../gameplay/draw/DrawManager.ts'
import {ErrorCode} from '../gameplay/defines/ErrorCode.ts'
import {expect, it} from 'vitest'
import {createCombatContext} from '../gameplay/combat/scenario/CombatFactory.ts'
import {DamageSource, DamageType, DotType} from '../gameplay/combat/damage/Enums.ts'
import {CombatReportEventType} from '../gameplay/combat/report/CombatReportEventType.ts'
import {BuffEffect_4_Dot} from '../gameplay/combat/unit/buff/effect/BuffEffect_4_Dot.ts'
import {BuffEffect_11_Shield} from '../gameplay/combat/unit/buff/effect/BuffEffect_11_Shield.ts'
import duel from '../assets/battles/duel.json'

it('原版全部怪物的等级上限和主线第 29 层难度', () => {
    const stars = new Map(getVanillaTables().UnitTemplate.map(row => [row.Id, row.Star]))
    const caps = new Map(getVanillaTables().QualityRuleTemplate.map(row => [row.Quality, row.MaxLevel]))
    const levels = new Map<number, number>()
    for (const monster of getVanillaTables().MonsterTemplate) {
        const star = stars.get(monster.UnitId)! + monster.Quality
        if (!(monster.Quality >= 0 && star <= 6 && monster.Level <= caps.get(star)!))
            throw Error('怪物等级超出预算 ' + monster.Id)
        levels.set(monster.Id, monster.Level)
    }
    for (const start of [306241, 306266, 306286, 306291, 306276, 306316]) {
        for (let i = 0; i < 5; i++) expect(levels.get(start + i)).toBe([306276, 306316].includes(start) ? 54 : 56)
    }
    for (const id of [10157, 10158])
        expect(getVanillaTables().DungeonTemplate.find(row => row.Id === id)).toMatchObject({
            BattleCount: 3,
            EnemyLevelRates: [100, 92, 82]
        })
})

it('五星券在其他池拒绝且不扣券, 常驻池单抽和十连只给五星', () => {
    const saves = SaveManager.inst().open({load: () => null, save: () => {}, now: () => 1})
    expect(saves.create({name: 'Ticket', seed: 42}).success).toBe(true)
    const inventory = InventoryManager.inst()
    const ticketItemId = 10005
    expect(inventory.add({itemId: ticketItemId, count: 11}).success).toBe(true)
    const before = inventory.getCount(ticketItemId)
    const tables = getVanillaTables()
    for (const pool of tables.DrawPoolTemplate.filter(row => row.Id !== 10001)) {
        expect(DrawManager.inst().draw({poolId: pool.Id, count: 1, ticketItemId})).toMatchObject({
            success: false,
            errorCode: ErrorCode.InvalidArgument
        })
        expect(inventory.getCount(ticketItemId)).toBe(before)
    }
    for (const count of [1, 10] as const) {
        const result = DrawManager.inst().draw({poolId: 10001, count, ticketItemId})
        if (!result.success) throw Error(result.message)
        const units = [...result.draw.Reward.Units, ...result.draw.Duplicates]
        expect(units).toHaveLength(count)
        for (const unit of units) expect(tables.UnitTemplate.find(row => row.Id === unit.TemplateId)!.Star).toBe(5)
    }
    expect(inventory.getCount(ticketItemId)).toBe(before - 11)
})

it('原版首通 20 组种子各抽 181 次, 核对骷髅占比, 重复星辉和角色广度', () => {
    const stars = new Map(getVanillaTables().UnitTemplate.map(row => [row.Id, row.Star]))
    const amounts = new Map(
        getVanillaTables().QualityRuleTemplate.map(row => [row.Quality, row.DuplicateStarshineCount])
    )
    let skeletons = 0,
        starshine = 0
    for (let sample = 0; sample < 20; sample++) {
        const saves = SaveManager.inst().open({load: () => null, save: () => {}, now: () => 1})
        expect(saves.create({name: 'Distribution' + sample, seed: 73000 + sample}).success).toBe(true)
        expect(PlayerManager.inst().selectStarterUnit({templateId: 1001}).success).toBe(true)
        expect(
            saves.mutate(() =>
                InventoryManager.inst().describeChange(10002, () =>
                    InventoryManager.inst().add({itemId: 10002, count: 167})
                )
            ).success
        ).toBe(true)
        expect(
            saves.mutate(() =>
                InventoryManager.inst().describeChange(10005, () =>
                    InventoryManager.inst().add({itemId: 10005, count: 4})
                )
            ).success
        ).toBe(true)
        const distinct = new Set<number>()
        for (let batch = 0; batch < 28; batch++) {
            const result = saves.mutate(() =>
                DrawManager.inst().draw({
                    poolId: 10001,
                    count: batch < 17 ? 10 : 1,
                    ticketItemId: batch < 24 ? 0 : 10005
                })
            )
            if (!result.success || !result.draw) throw Error('抽卡失败 ' + batch)
            const {Reward, Duplicates} = result.draw
            for (const {TemplateId} of [...Reward.Units, ...Duplicates]) {
                distinct.add(TemplateId)
                if (TemplateId === 1011) skeletons++
            }
            for (const {TemplateId} of Duplicates) starshine += amounts.get(stars.get(TemplateId)!)!
        }
        expect(distinct.size).toBeGreaterThanOrEqual(15)
    }
    expect(skeletons / 3620).toBeGreaterThanOrEqual(0.18)
    expect(skeletons / 3620).toBeLessThanOrEqual(0.3)
    expect(starshine / 20).toBeGreaterThanOrEqual(270)
    expect(starshine / 20).toBeLessThanOrEqual(300)
})

for (const [Seed, id, type, damage] of [
    [41002, 900001, DotType.Bleed, DamageType.Physical],
    [41003, 900002, DotType.Burn, DamageType.Magic],
    [41004, 900003, DotType.Poison, DamageType.True]
] as const) {
    it('原版护盾吸收规则 ' + DotType[type], () => {
        const effectId = id * 10 + 1
        const dot = {
            BuffTemplate: [
                {
                    Id: id,
                    Key: '',
                    Effects: [effectId],
                    Purpose: 2,
                    DisposedRule: 1,
                    Priority: 0,
                    BubbleTipsId: 0,
                    MaxStack: 1,
                    Visible: 1,
                    CanBreak: 0,
                    ReplaceRule: 4,
                    Mutes: [],
                    Desc: '持续伤害'
                }
            ],
            BuffEffectTemplate: [
                {
                    Id: effectId,
                    Key: '',
                    Effect: 4,
                    ActiveCondition: '0',
                    DisposedCondition: '',
                    Param1: 25,
                    Param2: type,
                    Param3: 100,
                    Param4: 1,
                    Param5: 3,
                    Param6: 0,
                    Param7: damage,
                    Param11: '',
                    Param12: '',
                    Param13: '',
                    Desc: '持续伤害'
                }
            ]
        }
        const context = createCombatContext(
            {...duel, Seed, Units: duel.Units.map((unit, i) => ({...unit, TemplateId: 1001 + i}))},
            {
                ...getVanillaTables(),
                BuffTemplate: [...getVanillaTables().BuffTemplate, ...dot.BuffTemplate],
                BuffEffectTemplate: [...getVanillaTables().BuffEffectTemplate, ...dot.BuffEffectTemplate]
            },
            undefined,
            undefined,
            undefined,
            [10005, id].map(BuffId => ({TargetUnitIndex: 1, GeneratorUnitIndex: 0, BuffId}))
        )
        try {
            context.prepare()
            const target = context.units[1]!
            const buffs = context.roster.buffs(target.id)
            const shield = buffs.getBuffEffectList(BuffEffect_11_Shield)[0]!
            const hp = target.hp,
                remaining = shield.remaining
            buffs.getBuffEffectList(BuffEffect_4_Dot)[0]!.tick(1)
            const event = context.report
                .eventsAfter(0)
                .find(row => row.EventType === CombatReportEventType.Damage && row.DamageSource === DamageSource.Dot)
            expect(event).toMatchObject({DotType: type, DamageType: damage})
            if (type === DotType.Poison) {
                expect(target.hp).toBeLessThan(hp)
                expect(shield.remaining).toBe(remaining)
            } else {
                expect(target.hp).toBe(hp)
                expect(shield.remaining).toBeLessThan(remaining)
            }
        } finally {
            context.stop()
        }
    })
}

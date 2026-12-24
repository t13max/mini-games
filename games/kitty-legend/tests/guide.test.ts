import {expect, it} from 'vitest'
import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {LINEUPS, COUNTERS, analyzeTeam, matchLineup} from '../gameplay/formation/Guide.ts'
import {SaveManager} from '../gameplay/save/SaveManager.ts'
import {PlayerManager} from '../gameplay/player/PlayerManager.ts'
import {FormationManager} from '../gameplay/formation/FormationManager.ts'
import {UnitManager} from '../gameplay/unit/UnitManager.ts'
import {PromotionManager} from '../gameplay/promotion/PromotionManager.ts'
import {runCombat} from '../gameplay/combat/scenario/CombatFactory.ts'
import duel from '../assets/battles/duel.json'

const tables = getVanillaTables()
it('升级上限按连续消耗计算, 不超过当前星级, 材料不足停在当前等级', () => {
    const manager = PromotionManager.inst()
    expect(manager.affordableLevel(tables, 1, 30, () => 3)).toBe(1)
    expect(manager.affordableLevel(tables, 1, 30, () => 18)).toBe(5)
    expect(manager.affordableLevel(tables, 29, 30, () => 99999)).toBe(30)
    expect(
        manager.affordableLevel(
            {...tables, PromotionTemplate: tables.PromotionTemplate.filter(row => row.Level !== 3)},
            1,
            30,
            () => 99
        )
    ).toBe(2)
})
it('推荐阵容优先保留首选, 替补不能抢占其他队角色或重复上阵', () => {
    const game = SaveManager.inst().open({load: () => null, save: () => {}, now: () => 1})
    game.create({name: 'Guide', seed: 13})
    PlayerManager.inst().selectStarterUnit({templateId: 1001})
    for (const templateId of [1009, 1025, 1033, 1044, 1034]) {
        expect(game.mutate(() => UnitManager.inst().create({templateId, count: 1})).success).toBe(true)
    }
    const formation = FormationManager.inst()
    expect(formation.set({type: 100, teamIndex: 2, positions: {0: 4}}).success).toBe(true)
    const overview = PlayerManager.inst().getGameOverview()!
    const info = analyzeTeam(overview, 100, 1, '高护甲')
    expect(info.incoming?.templateId).toBe(1034)
    expect(info.available.some(unit => unit.id === 4)).toBe(false)
    const team = matchLineup(LINEUPS[0]!.slots, info.available)
    expect(team.map(unit => unit?.id)).toEqual([1, 2, 3, 6, 5])
    expect(matchLineup([[1012, 1009], [1009]], info.available).map(unit => unit?.id)).toEqual([undefined, 2])
    expect(
        formation.set({type: 100, teamIndex: 1, positions: Object.fromEntries(team.map((unit, i) => [i, unit!.id]))})
            .success
    ).toBe(true)
    expect(formation.getData(100)!.Teams[1]!.UnitIdMap).toEqual({0: 4})
    expect(analyzeTeam(overview, 100, 1, '未知主题').counter).toBeUndefined()
})

it('全部主题都有可用对策, 推荐阵容能在同星同级的五人对战中取胜', () => {
    const groups = tables.EnemyGroupTemplate.filter(row =>
        tables.DungeonTemplate.find(d => d.Id === 10002)!.EnemyGroupIds.includes(row.Id)
    )
    expect(new Set(groups.map(g => g.Theme))).toEqual(new Set(Object.keys(COUNTERS)))
    const stars = new Map(tables.UnitTemplate.map(row => [row.Id, row.Star]))
    const monsters = new Map(tables.MonsterTemplate.map(row => [row.Id, row.UnitId]))
    for (const plan of LINEUPS) {
        expect(new Set(plan.slots.map(slot => slot[0])).size).toBe(5)
        for (const id of plan.slots.flat()) expect(stars.has(id)).toBe(true)
    }
    for (const group of groups) {
        const plan = LINEUPS.find(plan => plan.name === COUNTERS[group.Theme]!.lineup)!
        const ids = [...plan.slots.map(slot => slot[0]!), ...group.MonsterIds.map(id => monsters.get(id)!)]
        expect(ids).toHaveLength(10)
        const Units = ids.map((TemplateId, index) => ({
            ...duel.Units[0]!,
            TemplateId,
            FactionId: index < 5 ? 1 : 2,
            Level: 30,
            Stage: 2,
            Quality: 5 - stars.get(TemplateId)!
        }))
        expect(runCombat({...duel, Seed: 41, Units}).PlayerWon, group.Theme).toBe(true)
    }
})

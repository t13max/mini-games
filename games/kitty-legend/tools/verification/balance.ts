import {ShopManager} from '../../gameplay/shop/ShopManager.ts'
import {SaveManager} from '../../gameplay/save/SaveManager.ts'
import {PlayerManager} from '../../gameplay/player/PlayerManager.ts'
import {DrawManager} from '../../gameplay/draw/DrawManager.ts'
import {FormationManager} from '../../gameplay/formation/FormationManager.ts'
import {TowerManager} from '../../gameplay/tower/TowerManager.ts'
import {PromotionManager} from '../../gameplay/promotion/PromotionManager.ts'
import {getVanillaTables} from '../../gameplay/template/TemplateManager.ts'
import type {Result} from '../../gameplay/defines/Result.ts'
import {DailyManager} from '../../gameplay/daily/DailyManager.ts'
import {DungeonManager} from '../../gameplay/dungeon/DungeonManager.ts'
import {EquipmentManager} from '../../gameplay/equipment/EquipmentManager.ts'
import {UnitManager} from '../../gameplay/unit/UnitManager.ts'
import {InventoryManager} from '../../gameplay/inventory/InventoryManager.ts'

function check<T>(result: Result<T>) {
    if (!result.success) throw Error(result.message)
    return result.data
}

const samples = Number(process.argv[2] ?? 20)
if (!Number.isSafeInteger(samples) || samples < 1) throw Error('请输入正整数样本数')
const starters = getVanillaTables().StarterUnitTemplate
const team = {type: 100, teamIndex: 1}
function start(seed: number) {
    const game = SaveManager.inst().open({load: () => null, save: () => {}, now: () => 1})
    check(game.create({name: 'Balance', seed}))
    check(PlayerManager.inst().selectStarterUnit({templateId: starters[(seed - 1) % starters.length]!.UnitId}))
    check(game.mutate(() => DrawManager.inst().draw({poolId: 10001, count: 10, ticketItemId: 0})))
    check(game.mutate(() => FormationManager.inst().recommend(team)))
    return game
}

const days = Number(process.argv[3] ?? 0)
if (!Number.isInteger(days) || days < 0 || days > 36) throw Error('游戏天数应为 0 到 36')
const style = process.argv[4] ?? 'normal'
if (!['normal', 'beginner', 'planner'].includes(style)) throw Error('策略应为 beginner, normal 或 planner')
if (days) {
    for (let seed = 1; seed <= samples; seed++) campaign(seed, days)
} else {
    for (const targetLevel of [1, 5]) {
        const cleared = [0, 0, 0, 0, 0]
        let repeats = 0
        for (let seed = 1; seed <= samples; seed++) {
            const game = start(seed)
            const tower = TowerManager.inst()
            if (targetLevel > 1) {
                for (const unit of check(FormationManager.inst().getUnits(team))) {
                    check(game.mutate(() => PromotionManager.inst().levelUp({unitId: unit.id, targetLevel})))
                }
            }
            for (const [index, count] of cleared.entries()) {
                const {NodeIds, Level} = check(tower.generateLevel())
                const themes = NodeIds.map(nodeId => check(tower.getChallenge({nodeId})).Encounters[0]!.Theme)
                if (new Set(themes).size !== themes.length) repeats++
                if (check(tower.runCurrent({nodeId: NodeIds[0]!})).Tower.Level === Level) break
                cleared[index] = count + 1
            }
        }
        console.log({samples, targetLevel, cleared, repeats})
    }
}

function campaign(seed: number, days: number) {
    const game = start(seed)
    const tables = getVanillaTables()
    const tower = TowerManager.inst()
    const daily = DailyManager.inst()
    const dungeon = DungeonManager.inst()
    const formation = FormationManager.inst()
    const promotion = PromotionManager.inst()
    const equipment = EquipmentManager.inst()
    const count = (id: number) => InventoryManager.inst().getCount(id)
    const teams = [check(formation.get(team)).PositionUnitMap]
    const history: number[] = []
    const routes = [0, 0]
    const firstWins: number[] = []
    const remainingStamina: number[] = []
    const losses = new Map<number, number>()
    let stall = 0
    let longest = 0
    function train() {
        const ids = teams.flatMap(row => Object.values(row))
        const units = UnitManager.inst().getAll()
        for (const unit of units) {
            if (unit.duplicates)
                check(game.mutate(() => promotion.convertDuplicate({unitId: unit.id, count: unit.duplicates})))
        }
        const roster = ids.map(id => units.find(unit => unit.id === id)!)
        for (const unit of roster) {
            const unitId = unit.id
            const stage = tables.UnitStageTemplate.find(
                row => row.UnitId === unit.templateId && row.FromStage === unit.stage
            )
            if (stage && stage.CostItemIds.every((item, i) => count(item) >= stage.CostCounts[i]!))
                check(game.mutate(() => promotion.advanceStage({unitId})))
            const rule = tables.QualityRuleTemplate.find(row => row.Quality === unit.star + 1)
            if (rule && count(rule.UpgradeCostItemId) >= rule.UpgradeCostCount)
                check(game.mutate(() => promotion.upgradeQuality({unitId})))
        }
        // 按队伍相差五级分配胶囊, 只用背包已有资源.
        let budget = count(10003)
        const targets = roster.map(unit => unit.level)
        for (let level = 2; level <= 70; level++) {
            for (const [i, unit] of roster.entries()) {
                const target = level - Math.floor(i / 5) * 5
                if (target !== targets[i]! + 1 || target > unit.maxLevel) continue
                const cost = tables.PromotionTemplate.find(row => row.Level === target)!.CostCount
                if (cost <= budget) {
                    budget -= cost
                    targets[i] = target
                }
            }
        }
        for (const [i, unit] of roster.entries()) {
            if (targets[i]! > unit.level)
                check(game.mutate(() => promotion.levelUp({unitId: unit.id, targetLevel: targets[i]!})))
        }
        const accessories = equipment.getAllAccessories()
        for (const item of accessories) {
            if (item.owner) continue
            const unitId = ids.find(id => {
                const worn = accessories.filter(other => other.owner === id)
                return worn.length < 2 && !worn.some(other => other.templateId === item.templateId)
            })
            if (!unitId) continue
            check(game.mutate(() => equipment.wearAccessory({unitId, accessoryId: item.id})))
            item.owner = unitId
        }
        const gear = equipment.getAll()
        for (const item of gear) {
            if (item.owner) continue
            const unitId = ids
                .filter(id => !gear.some(other => other.owner === id && other.slot === item.slot))
                .sort((a, b) => gear.filter(x => x.owner === a).length - gear.filter(x => x.owner === b).length)[0]
            if (!unitId) continue
            check(game.mutate(() => equipment.equip({unitId, equipId: item.id})))
            item.owner = unitId
        }
        for (const item of gear.filter(item => item.owner).sort((a, b) => a.level - b.level)) {
            const cost = tables.EquipEnhanceTemplate.find(row => row.Level === item.level + 1)
            if (cost && count(cost.CoinItemId) >= cost.CoinCount && count(cost.MaterialItemId) >= cost.MaterialCount)
                check(game.mutate(() => equipment.enhance({equipId: item.id})))
        }
    }

    function farm(type: number, attempts: number, maxLevel = 10) {
        const rows = tables.DungeonTemplate.filter(
            row =>
                row.Level <= maxLevel &&
                row.Type === type &&
                row.RequiredTowerLevel < tower.get().Level &&
                row.BattleCount <= teams.length
        )
        if (!rows.length) return
        for (const [i, positions] of teams.entries())
            check(game.mutate(() => formation.set({type, teamIndex: i + 1, positions})))
        const progress = check(dungeon.getProgress({type}))
        let best = rows.filter(row => progress.ClearedIds.includes(row.Id)).at(-1)?.Id
        for (const row of rows) {
            if (progress.ClearedIds.includes(row.Id)) continue
            if (!attempts || !daily.hasStamina(row.StaminaCost)) break
            attempts--
            if (!check(dungeon.run({dungeonId: row.Id})).Series.PlayerWon) break
            best = row.Id
        }
        const runs = Math.min(attempts, Math.floor(daily.get().stamina / rows[0]!.StaminaCost))
        const isAwakening = type >= 3 && type <= 6 && maxLevel === 10
        if (isAwakening && !rows.some(row => row.Id === best && row.Level >= 6)) return
        if (best && runs) check(dungeon.sweep({dungeonId: best, count: runs}))
    }

    function rewardPriority(nodeId: number) {
        const node = tables.TowerNodeTemplate.find(row => row.Id === nodeId)!
        return Number(
            tables.RewardTemplate.find(row => row.Id === node.RewardId)!.Guaranteed.some(spec =>
                spec.startsWith('1*10003*')
            )
        )
    }

    function pushTower() {
        while (tower.get().Level <= 30) {
            const {Level, NodeIds} = check(tower.generateLevel())
            if (Level > teams.length * 10) break
            const order = [...NodeIds]
            if (style === 'planner') {
                // 只根据当前可见的路线奖励优先补经验.
                order.sort((a, b) => rewardPriority(b) - rewardPriority(a))
            }
            if (style === 'beginner') order.length = 1
            for (const nodeId of order) {
                const i = NodeIds.indexOf(nodeId)
                const series = check(tower.runCurrent({nodeId})).Series
                if (!series.PlayerWon) losses.set(Level, (losses.get(Level) ?? 0) + 1)
                if (series.PlayerWon) {
                    if (!losses.has(Level)) firstWins.push(Level)
                    routes[i] = routes[i]! + 1
                    break
                }
            }
            if (tower.get().Level === Level) break
        }
    }

    for (let day = 1; day <= days; day++) {
        if (day > 1) check(game.mutate(() => daily.advanceDay()))
        check(game.mutate(() => daily.signIn()))
        const shop = ShopManager.inst()
        for (const product of style === 'beginner' ? [] : shop.get().products) {
            if (![40048, 40049].includes(product.rewardId) || product.locked) continue
            const amount = Math.min(product.count, product.limit - product.bought)
            for (let i = 0; i < amount && count(product.currencyId) >= product.cost; i++)
                check(game.mutate(() => shop.buy({index: product.slot})))
        }
        for (const item of [10002, 10005]) {
            const tickets = count(item)
            for (let i = 0; i < tickets; i++)
                check(
                    game.mutate(() =>
                        DrawManager.inst().draw({poolId: 10001, count: 1, ticketItemId: item === 10002 ? 0 : item})
                    )
                )
        }
        const level = tower.get().Level
        if (
            teams.length < 3 &&
            level >= (teams.length === 1 ? 8 : 16) &&
            UnitManager.inst().getAll().length >= (teams.length + 1) * 5
        ) {
            const req = {type: 100, teamIndex: teams.length + 1}
            check(game.mutate(() => formation.recommend(req)))
            teams.push(check(formation.get(req)).PositionUnitMap)
        }
        train()
        if (day === 1) pushTower()
        farm(2, day === 1 ? 4 : level <= 5 ? 7 : 5)
        farm(1, level > 15 ? 1 : 3)
        // 第六层开始掉觉醒素材, 仍缺进化素材时回扫第五层.
        const needs = new Map<number, number>()
        const active = teams.flatMap(row => Object.values(row))
        for (const unit of UnitManager.inst()
            .getAll()
            .filter(unit => active.includes(unit.id))) {
            const recipe = tables.UnitStageTemplate.find(
                row => row.UnitId === unit.templateId && row.FromStage === unit.stage
            )
            if (!recipe || (unit.stage === 1 && level <= 15)) continue
            for (const [i, id] of recipe.CostItemIds.entries())
                needs.set(id, (needs.get(id) ?? 0) + recipe.CostCounts[i]!)
        }
        const missing = [...needs]
            .map(([id, n]) => ({id, amount: n - count(id)}))
            .filter(row => row.amount > 0)
            .sort((a, b) => b.amount - a.amount)
        const material = missing[0]?.id
        if (material)
            farm(
                3 + Math.floor((material - 10007) / 2),
                Math.min(5, 1 + Math.ceil(missing[0]!.amount / 12)),
                material % 2 ? 5 : 10
            )
        if (level > 15) farm(11, day % 3 === 0 ? 2 : 1)
        farm(7 + ((day - 1) % 4), 5)
        if (style === 'planner' && daily.hasStamina(6)) farm(2, Math.floor(daily.get().stamina / 6))
        train()
        pushTower()
        const floor = tower.get().Level - 1
        history.push(floor)
        remainingStamina.push(daily.get().stamina)
        stall = floor === level - 1 ? stall + 1 : 0
        longest = Math.max(stall, longest)
        if (floor === 30) break
    }
    const levels = teams.map((_, index) =>
        check(formation.getUnits({type: 100, teamIndex: index + 1})).map(unit => unit.level)
    )
    console.log(
        JSON.stringify({
            seed,
            style,
            history,
            firstWins,
            remainingStamina,
            levels,
            longest,
            routes,
            losses: Object.fromEntries(losses),
            gear: equipment.getAll().filter(x => x.owner).length,
            accessories: equipment.getAllAccessories().filter(x => x.owner).length,
            stages: teams.map((_, index) =>
                check(formation.getUnits({type: 100, teamIndex: index + 1})).map(unit => unit.stage)
            )
        })
    )
}

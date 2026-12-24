import {UnitTemplate, type DungeonTemplate, type Tables} from '../template/Templates.ts'
import {FormationManager} from '../formation/FormationManager.ts'
import {DailyManager} from '../daily/DailyManager.ts'
import {TemplateManager} from '../template/TemplateManager.ts'
import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import {fail, type Result} from '../defines/Result.ts'
import type {CombatTables} from '../combat/scenario/CombatScenario.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import {SaveManager} from '../save/SaveManager.ts'
import type {SaveData, DungeonBattleData, DungeonData} from '../data/Datas.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import {CombatSeriesManager} from '../combat/CombatSeriesManager.ts'
import type {
    BattleSeriesResp,
    SettlementInfo,
    RunDungeonResp,
    SweepDungeonResp,
    DungeonChallengeResp,
    DungeonProgressResp,
    GetDungeonChallengeReq,
    RunDungeonReq,
    SweepDungeonReq,
    GetDungeonProgressReq
} from '../contracts/DungeonContracts.ts'
/**
 * 挑战生成和校验所需的副本配置.
 */
export type DungeonTables = Pick<
    Tables,
    'MonsterTemplate' | 'DungeonTemplate' | 'EnemyGroupTemplate' | 'TowerTemplate' | 'TowerNodeTemplate'
>

/**
 * 副本管理器. 负责敌阵预览, 连战, 扫荡和进度结算.
 */
export class DungeonManager extends ServiceBase {

    /**
     * 获取指定类型的副本进度.
     */
    getProgress({type}: GetDungeonProgressReq): Result<DungeonProgressResp> {
        if (!Number.isSafeInteger(type) || type <= 0) return fail(ErrorCode.InvalidArgument, '玩法类型无效')
        const query = () => ({success: true as const, data: structuredClone(this.getProgressData(type))})
        return DataManager.inst().current?.DungeonMap[type]
            ? query()
            : SaveManager.inst().mutate<DungeonProgressResp>(query)
    }

    /**
     * 获取或初始化存档中的副本进度.
     */
    getProgressData(type: number): DungeonData {
        return (DataManager.inst().save.DungeonMap[type] ??= {
            Type: type,
            UnlockedLevel: 1,
            ClearedIds: [],
            ClearCountMap: {},
            BestDurationMap: {}
        })
    }

    /**
     * 查询并固定当前存档的副本敌阵.
     */
    getChallenge({dungeonId}: GetDungeonChallengeReq, tables: DungeonTables = TemplateManager.inst().tables) {
        const query = () => this.preview(dungeonId, tables)
        return DataManager.inst().current?.DungeonBattleMap[dungeonId]
            ? query()
            : SaveManager.inst().mutate<DungeonChallengeResp>(query)
    }

    /**
     * 在当前存档操作内生成预览, 供塔节点和副本共用.
     */
    preview(dungeonId: number, tables: DungeonTables): Result<DungeonChallengeResp> {
        const result = this.getChallengeData(dungeonId, tables)
        if (!result.success) return result
        return {success: true, data: this.getChallengePreview(result.data)}
    }

    /**
     * 填充敌阵展示所需的单位名称和等级.
     */
    describeChallenge(challenge: DungeonChallengeResp, tables: DungeonTables) {
        const data = challenge.Encounters.map(row => ({
            index: row.BattleIndex,
            groupId: row.EnemyGroupId,
            theme: row.Theme,
            rate: row.EnemyLevelRate,
            monsters: row.MonsterIds.map(id => {
                const monster = tables.MonsterTemplate.find(template => template.Id === id)!
                const unit = TemplateManager.inst().get(UnitTemplate, monster.UnitId)!
                return {
                    id,
                    unitId: unit.Id,
                    name: unit.Name,
                    level: this.getMonsterLevel(monster.Level, row.EnemyLevelRate),
                    stage: monster.Stage
                }
            })
        }))
        return data
    }

    /**
     * 运行副本连续战斗并完成整组结算. 战败同样扣除体力.
     */
    run(
        req: RunDungeonReq,
        tables: DungeonTables = TemplateManager.inst().tables,
        combat: CombatTables = TemplateManager.inst().tables
    ) {
        return SaveManager.inst().mutate<RunDungeonResp, SettlementInfo>(() => this.runData(req, tables, combat))
    }

    private runData({dungeonId: id, seed = 0}: RunDungeonReq, tables: DungeonTables, combat: CombatTables) {
        const dungeon = tables.DungeonTemplate.find(row => row.Id === id)
        if (!dungeon) return fail(ErrorCode.TemplateNotFound, '副本不存在')
        const result = this.planBattles(dungeon, seed, true, tables, combat)
        if (!result.success) return result
        return this.settle(dungeon, result.data.run())
    }

    /**
     * 准备实时副本, 最后一场结束后才扣体力并写入进度.
     */
    begin({dungeonId, seed = 0}: RunDungeonReq, tables = TemplateManager.inst().tables) {
        const dungeon = tables.DungeonTemplate.find(row => row.Id === dungeonId)
        if (!dungeon) return fail(ErrorCode.TemplateNotFound, '副本不存在')
        return CombatSeriesManager.inst().begin<RunDungeonResp>(
            () => this.planBattles(dungeon, seed, true, tables, tables),
            series => this.settle(dungeon, series)
        )
    }

    private settle(dungeon: DungeonTemplate, series: BattleSeriesResp) {
        const cost = DailyManager.inst().consumeStamina(dungeon.StaminaCost)
        if (!cost.success) return cost
        return this.completeData(dungeon, series)
    }

    /**
     * 校验挑战并生成各场请求.
     */
    planBattles(
        dungeon: DungeonTemplate,
        seed: number,
        validateUnlock: boolean,
        tables: DungeonTables,
        combat: CombatTables
    ) {
        const save = DataManager.inst().save

        if (validateUnlock) {
            const progress = this.getProgressData(dungeon.Type)
            if (dungeon.Level > progress.UnlockedLevel) return fail(ErrorCode.NotUnlocked, '副本尚未解锁')
            if (dungeon.RequiredTowerLevel >= save.Tower.Level) return fail(ErrorCode.NotUnlocked, '主线通关层数不足')
            if (dungeon.StaminaCost < 0) return fail(ErrorCode.InvalidState, '体力消耗不能为负数')
            if (!DailyManager.inst().hasStamina(dungeon.StaminaCost))
                return fail(ErrorCode.ResourceNotEnough, '体力不足')
        }
        const id = dungeon.Id
        if ((seed | 0) !== seed) return fail(ErrorCode.InvalidArgument, '战斗种子无效')
        const challenge = this.getChallengeData(id, tables)
        if (!challenge.success) return challenge
        const teams = FormationManager.inst().getTeamUnitData(dungeon.Type, dungeon.BattleCount, dungeon.FormationLimit)
        if (!teams.success) return teams
        // 原版在战前预检两种奖励, 胜利后按首通状态再次预检, 各次随机抽取都影响存档序列.
        if (validateUnlock) {
            const error = RewardManager.inst().validateRewardData([dungeon.RewardId, dungeon.FirstClearRewardId])
            if (error) return error
        }
        return CombatSeriesManager.inst().plan(id, challenge.data.Encounters, teams.data, seed, tables, combat)
    }

    /**
     * 更新通关记录与首通奖励.
     */
    private completeData(dungeon: DungeonTemplate, series: BattleSeriesResp) {
        const id = dungeon.Id
        const progress = this.getProgressData(dungeon.Type)
        const first = series.won && !progress.ClearedIds.includes(id)
        const ids = series.won ? [dungeon.RewardId, first ? dungeon.FirstClearRewardId : 0] : []
        const error = RewardManager.inst().validateRewardData(ids)
        if (error) return error
        const reward = RewardManager.inst().receiveBatch(ids)
        if (!reward.success) return reward
        if (series.won) {
            if (first) progress.ClearedIds.push(id)
            progress.UnlockedLevel = Math.max(progress.UnlockedLevel, dungeon.Level + 1)
            progress.ClearCountMap[id] = (progress.ClearCountMap[id] ?? 0) + 1
            progress.BestDurationMap[id] = Math.min(progress.BestDurationMap[id] ?? Infinity, series.duration)
        }
        const Series = CombatSeriesManager.inst().toResp(series)
        const data: RunDungeonResp = {
            Combat: Series.Combats.at(-1)!,
            Series,
            Reward: reward.data,
            Progress: structuredClone(progress),
            Challenge: this.getChallengePreview(DataManager.inst().save.DungeonBattleMap[id]!)
        }
        return {success: true as const, data, battles: series.battles, rewards: reward.rewards, isFirstClear: first}
    }

    /**
     * 扫荡已经通关的副本. 仅发放普通奖励, 按最快时间和层数计算倍率.
     */
    sweep(req: SweepDungeonReq, tables: DungeonTables = TemplateManager.inst().tables) {
        return SaveManager.inst().mutate<SweepDungeonResp, Pick<SettlementInfo, 'rewards'>>(() =>
            this.sweepData(req, tables)
        )
    }

    private sweepData({dungeonId: id, count}: SweepDungeonReq, tables: DungeonTables) {
        const dungeon = tables.DungeonTemplate.find(row => row.Id === id)
        if (!dungeon) return fail(ErrorCode.TemplateNotFound, '副本不存在')
        const progress = this.getProgressData(dungeon.Type)
        if (!Number.isSafeInteger(count) || count <= 0) return fail(ErrorCode.InvalidArgument, '扫荡次数必须大于 0')

        const best = progress.BestDurationMap[id]
        if (!progress.ClearedIds.includes(id) || best === undefined) return fail(ErrorCode.NotUnlocked, '副本尚未通关')
        const error = RewardManager.inst().validateRewardData([dungeon.RewardId])
        if (error) return error
        if (dungeon.SweepLevelStep <= 0) return fail(ErrorCode.InvalidState, '扫荡层数步长配置无效')
        let multiplier = dungeon.SweepBaseRewardCount + Math.floor((dungeon.Level - 1) / dungeon.SweepLevelStep)
        if (dungeon.SweepFastDuration > 0 && best <= Math.fround(dungeon.SweepFastDuration))
            multiplier += dungeon.SweepFastBonusCount
        if (multiplier <= 0) return fail(ErrorCode.InvalidState, '扫荡奖励倍率配置无效')
        const cost = dungeon.StaminaCost * count
        const clears = (progress.ClearCountMap[id] ?? 0) + count
        if (cost < 0 || cost > 0x7fffffff || count * multiplier > 0x7fffffff || clears > 0x7fffffff)
            return fail(ErrorCode.InvalidArgument, '扫荡数量超出范围')
        const stamina = DailyManager.inst().consumeStamina(cost)
        if (!stamina.success) return stamina
        progress.ClearCountMap[id] = clears
        const reward = RewardManager.inst().receiveBatch([dungeon.RewardId], count * multiplier)
        if (!reward.success) return reward
        const data: SweepDungeonResp = {
            Count: count,
            RewardMultiplier: multiplier,
            BestDuration: best,
            Reward: reward.data,
            Daily: structuredClone(DataManager.inst().save.Daily)
        }
        return {success: true as const, data, rewards: reward.rewards}
    }

    private combineSeed(saveSeed: number, dungeonId: number) {
        const value = saveSeed ^ Math.imul(dungeonId, 0x9e3779b9)
        return value ^ (value >>> 16)
    }

    private buildChallengeData(seed: number, dungeon: DungeonTemplate, tables: DungeonTables) {
        const {BattleCount, EnemyLevelRates, EnemyGroupIds, EnemyGroupWeights, FormationLimit} = dungeon
        if (BattleCount < 1 || BattleCount > 3)
            return fail(ErrorCode.InvalidState, '副本连续战斗数量必须在 1 到 3 之间')
        if (EnemyLevelRates.length !== BattleCount || EnemyLevelRates.some(rate => rate < 1 || rate > 100)) {
            return fail(ErrorCode.InvalidState, '副本各场敌人等级比例配置无效')
        }
        if (
            !EnemyGroupIds.length ||
            EnemyGroupIds.length !== EnemyGroupWeights.length ||
            new Set(EnemyGroupIds).size !== EnemyGroupIds.length
        ) {
            return fail(ErrorCode.InvalidState, '副本敌方编组配置不完整')
        }
        const candidates = []
        for (const [index, id] of EnemyGroupIds.entries()) {
            const weight = EnemyGroupWeights[index]!
            if (weight <= 0) return fail(ErrorCode.InvalidState, '敌方编组权重必须大于 0')
            const group = tables.EnemyGroupTemplate.find(row => row.Id === id)
            if (!group) return fail(ErrorCode.TemplateNotFound, '敌方编组不存在')
            if (!group.Theme.trim() || !group.MonsterIds.length || group.MonsterIds.length > FormationLimit) {
                return fail(ErrorCode.InvalidState, '敌方编组 ' + id + ' 配置无效')
            }
            const units = group.MonsterIds.map(
                monster => tables.MonsterTemplate.find(row => row.Id === monster)?.UnitId
            )
            if (units.includes(undefined))
                return fail(ErrorCode.TemplateNotFound, '敌方编组 ' + id + ' 引用了不存在的怪物')
            if (!group.AllowDuplicateUnit && new Set(units).size !== units.length)
                return fail(ErrorCode.InvalidState, '敌方编组 ' + id + ' 包含重复单位')
            candidates.push({group, weight})
        }
        if (new Set(candidates.map(row => row.group.Theme)).size < BattleCount)
            return fail(ErrorCode.InvalidState, '副本候选敌阵的机制主题不足')
        const random = new RandomUtils(this.combineSeed(seed, dungeon.Id))
        const selectedThemes = new Set<string>()
        const data: DungeonBattleData = {DungeonId: dungeon.Id, Encounters: []}
        for (const [index, rate] of EnemyLevelRates.entries()) {
            const available = candidates.filter(row => !selectedThemes.has(row.group.Theme))
            let value = random.next(available.reduce((sum, row) => sum + row.weight, 0))
            const {group} = available.find(row => (value -= row.weight) < 0)!
            selectedThemes.add(group.Theme)
            data.Encounters.push({
                BattleIndex: index + 1,
                EnemyGroupId: group.Id,
                Theme: group.Theme,
                EnemyLevelRate: rate,
                MonsterIds: [...group.MonsterIds]
            })
        }
        return {success: true as const, data}
    }

    private validateStoredChallenge(dungeon: DungeonTemplate, data: DungeonBattleData, tables: DungeonTables) {
        if (
            data.DungeonId !== dungeon.Id ||
            !Array.isArray(data.Encounters) ||
            data.Encounters.length !== dungeon.BattleCount
        ) {
            return fail(ErrorCode.InvalidState, '存档内的副本敌阵与当前配置不一致')
        }
        const themes = new Set<string>()
        const indices = new Set<number>()
        for (const row of data.Encounters) {
            if (!row?.Theme || indices.has(row.BattleIndex) || themes.has(row.Theme))
                return fail(ErrorCode.InvalidState, '存档内的副本敌阵顺序或主题无效')
            indices.add(row.BattleIndex)
            themes.add(row.Theme)
            if (
                !Number.isInteger(row.BattleIndex) ||
                row.BattleIndex < 1 ||
                row.BattleIndex > dungeon.BattleCount ||
                row.EnemyLevelRate !== dungeon.EnemyLevelRates[row.BattleIndex - 1]
            )
                return fail(ErrorCode.InvalidState, '存档内的敌人等级比例已经失效')
            if (
                !Array.isArray(row.MonsterIds) ||
                !row.MonsterIds.length ||
                row.MonsterIds.length > dungeon.FormationLimit ||
                row.MonsterIds.some(id => !tables.MonsterTemplate.some(monster => monster.Id === id))
            )
                return fail(ErrorCode.InvalidState, '存档内的怪物编组已经失效')
        }
        return {success: true as const, data}
    }

    /**
     * 查询并固定当前存档的副本敌阵. 已有记录失效时保留现场, 不重新抽取.
     */
    getChallengeData(dungeonId: number, tables: DungeonTables, save: SaveData = DataManager.inst().save) {
        const dungeon = tables.DungeonTemplate.find(row => row.Id === dungeonId)
        if (!dungeon) return fail(ErrorCode.TemplateNotFound, '副本不存在')
        const existing = save.DungeonBattleMap[dungeonId]
        if (existing) return this.validateStoredChallenge(dungeon, existing, tables)
        const result = this.buildChallengeData(save.Seed, dungeon, tables)
        if (result.success) save.DungeonBattleMap[dungeonId] = result.data
        return result
    }

    /**
     * 各场独立缩放怪物等级. 原版使用整数除法四舍五入, 最低一级.
     */
    getMonsterLevel(level: number, rate: number) {
        return Math.max(1, Math.floor((level * rate + 50) / 100))
    }

    /**
     * 将已固定的敌阵转换为挑战预览.
     */
    private getChallengePreview({DungeonId, Encounters}: DungeonBattleData): DungeonChallengeResp {
        return {DungeonId, BattleCount: Encounters.length, Encounters: structuredClone(Encounters)}
    }
}

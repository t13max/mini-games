import type {DungeonTemplate} from '../../template/DungeonTemplate.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {fail} from '../../service/Result.ts'
import {GameplayService, gameplay} from '../../service/GameplayService.ts'
import {DailyManager} from '../daily/DailyManager.ts'
import type {CombatTables} from '../../combat/CombatScenario.ts'
import {getChallengeData, getMonsterLevel, type DungeonTables} from './DungeonChallenge.ts'
import type {DungeonBattleData, DungeonData} from '../../data/Datas.ts'
import {FormationManager} from '../formation/FormationManager.ts'
import {CombatSeriesManager} from '../../combat/CombatSeriesManager.ts'
import type {
    AdventureResp,
    GetDungeonChallengeReq,
    RunDungeonReq,
    SweepDungeonReq,
    GetDungeonProgressReq
} from '../../contracts/DungeonContracts.ts'
import {validateRewardData, complete} from './AdventureSettlement.ts'

/**
 * 副本管理器. 每次请求传入当前生效的副本表, 允许按需加载敌阵和战斗配置.
 */
export class DungeonManager extends GameplayService {
    /**
     * 获取指定类型的副本进度.
     */
    getProgress({type}: GetDungeonProgressReq) {
        if (!Number.isSafeInteger(type) || type <= 0) return fail(ErrorCode.InvalidArgument, '玩法类型无效')
        return {success: true as const, data: structuredClone(this.getProgressData(type))}
    }

    /**
     * 获取或初始化存档中的副本进度.
     */
    getProgressData(type: number): DungeonData {
        return (this.save.DungeonMap[type] ??= {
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
    getChallenge({dungeonId}: GetDungeonChallengeReq, tables: DungeonTables) {
        const result = this.getChallengeData(dungeonId, tables)
        if (!result.success) return result
        return this.describeChallenge(result.data, tables)
    }

    /**
     * 获取并固定当前存档的敌方编组.
     */
    getChallengeData(dungeonId: number, tables: DungeonTables) {
        return getChallengeData(this.save, dungeonId, tables)
    }

    private describeChallenge(challenge: DungeonBattleData, tables: DungeonTables) {
        const data = challenge.Encounters.map(row => ({
            index: row.BattleIndex,
            groupId: row.EnemyGroupId,
            theme: row.Theme,
            rate: row.EnemyLevelRate,
            monsters: row.MonsterIds.map(id => {
                const monster = tables.MonsterTemplate.find(template => template.Id === id)!
                const unit = this.tables.UnitTemplate.find(template => template.Id === monster.UnitId)!
                return {
                    id,
                    name: unit.Name,
                    level: getMonsterLevel(monster.Level, row.EnemyLevelRate),
                    stage: monster.Stage
                }
            })
        }))
        return {success: true as const, data}
    }

    /**
     * 运行副本连续战斗并完成整组结算. 战败同样扣除体力.
     */
    run({dungeonId: id, seed = 0}: RunDungeonReq, tables: DungeonTables, combat?: CombatTables) {
        const dungeon = tables.DungeonTemplate.find(row => row.Id === id)
        if (!dungeon) return fail(ErrorCode.TemplateNotFound, '副本不存在')
        const result = this.runBattleData(dungeon, seed, true, tables, combat)
        if (!result.success) return result
        const cost = this.getService(DailyManager).consumeStamina(dungeon.StaminaCost)
        if (!cost.success) return cost
        return this.completeData(dungeon, result.data)
    }

    /**
     * 依次执行各场战斗.
     */
    runBattleData(
        dungeon: DungeonTemplate,
        seed: number,
        validateUnlock: boolean,
        tables: DungeonTables,
        combat?: CombatTables
    ) {
        const save = this.save,
            game = this.tables

        if (validateUnlock) {
            const progress = this.getProgressData(dungeon.Type)
            if (dungeon.Level > progress.UnlockedLevel) return fail(ErrorCode.NotUnlocked, '副本尚未解锁')
            if (dungeon.RequiredTowerLevel >= save.Tower.Level) return fail(ErrorCode.NotUnlocked, '主线通关层数不足')
            if (dungeon.StaminaCost < 0) return fail(ErrorCode.InvalidState, '体力消耗不能为负数')
            if (!gameplay(save, game, DailyManager).hasStamina(dungeon.StaminaCost))
                return fail(ErrorCode.ResourceNotEnough, '体力不足')
        }
        const id = dungeon.Id
        if ((seed | 0) !== seed) return fail(ErrorCode.InvalidArgument, '战斗种子无效')
        const challenge = this.getChallengeData(id, tables)
        if (!challenge.success) return challenge
        const teams = gameplay(save, game, FormationManager).getTeamUnitData(
            dungeon.Type,
            dungeon.BattleCount,
            dungeon.FormationLimit
        )
        if (!teams.success) return teams
        // 原版在战前预检两种奖励, 胜利后按首通状态再次预检, 各次随机抽取都影响存档序列.
        if (validateUnlock) {
            const error = validateRewardData(save, game, [dungeon.RewardId, dungeon.FirstClearRewardId])
            if (error) return error
        }
        const result = new CombatSeriesManager(save, tables, combat).runData(
            id,
            challenge.data.Encounters,
            teams.data,
            seed
        )
        if (!result.success) return result

        return result
    }

    /**
     * 更新通关记录与首通奖励.
     */
    completeData(dungeon: DungeonTemplate, series: Omit<AdventureResp, 'message'>) {
        const save = this.save,
            game = this.tables

        const id = dungeon.Id
        if (!series.won) return complete(save, game, [], 0, '第 ' + series.battles.length + ' 场未通过', series)
        const progress = this.getProgressData(dungeon.Type)
        const first = !progress.ClearedIds.includes(id)
        const ids = [dungeon.RewardId, first ? dungeon.FirstClearRewardId : 0]
        const error = validateRewardData(save, game, ids)
        if (error) return error
        if (first) progress.ClearedIds.push(id)
        progress.UnlockedLevel = Math.max(progress.UnlockedLevel, dungeon.Level + 1)
        progress.ClearCountMap[id] = (progress.ClearCountMap[id] ?? 0) + 1
        progress.BestDurationMap[id] = Math.min(progress.BestDurationMap[id] ?? Infinity, series.duration)
        return complete(save, game, ids, 1, first ? '首次通关' : '通关成功', series)
    }

    /**
     * 扫荡已经通关的副本. 仅发放普通奖励, 按最快时间和层数计算倍率.
     */
    sweep({dungeonId: id, count}: SweepDungeonReq, tables: DungeonTables) {
        const save = this.save,
            game = this.tables
        const dungeon = tables.DungeonTemplate.find(row => row.Id === id)
        if (!dungeon) return fail(ErrorCode.TemplateNotFound, '副本不存在')
        const progress = this.getProgressData(dungeon.Type)
        if (!Number.isSafeInteger(count) || count <= 0) return fail(ErrorCode.InvalidArgument, '扫荡次数必须大于 0')

        const best = progress.BestDurationMap[id]
        if (!progress.ClearedIds.includes(id) || best === undefined) return fail(ErrorCode.NotUnlocked, '副本尚未通关')
        const error = validateRewardData(save, game, [dungeon.RewardId])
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
        const stamina = gameplay(save, game, DailyManager).consumeStamina(cost)
        if (!stamina.success) return stamina
        progress.ClearCountMap[id] = clears
        const result = complete(
            save,
            game,
            [dungeon.RewardId],
            count * multiplier,
            '扫荡 ' + count + ' 次，奖励倍率 ' + multiplier
        )
        return result.success ? {...result, data: {...result.data, rewardMultiplier: multiplier}} : result
    }
}

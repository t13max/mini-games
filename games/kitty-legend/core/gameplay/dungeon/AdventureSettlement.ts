import {DataManager} from '../../data/DataManager.ts'
import {TowerManager} from '../tower/TowerManager.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import {DungeonManager} from './DungeonManager.ts'
import {getIssuedReward} from '../reward/RewardResult.ts'
import {getChallengePreview} from './DungeonChallenge.ts'
import type {
    GetDungeonProgressReq,
    GetDungeonChallengeReq,
    AdventureReq,
    AdventureResp,
    CombatSeriesResp,
    RunDungeonResp,
    SweepDungeonResp
} from '../../contracts/DungeonContracts.ts'
import type {GetTowerNodeChallengeReq, RunTowerNodeResp, TowerResp} from '../../contracts/TowerContracts.ts'
import type {RewardInfo} from '../../contracts/RewardContracts.ts'
import type {Result} from '../../defines/Result.ts'
import type {CombatTables} from '../../combat/CombatScenario.ts'
import type {DungeonTables} from './DungeonChallenge.ts'
import type {DungeonData, SaveData} from '../../data/Datas.ts'
import {SaveManager} from '../save/SaveManager.ts'

/**
 * 查询并固定当前存档的副本敌阵. 重复预览只校验存档, 不改写时间戳.
 */
export function getChallenge(req: GetDungeonChallengeReq | GetTowerNodeChallengeReq, tables: DungeonTables) {
    const query = () =>
        'nodeId' in req
            ? TowerManager.inst().getChallenge(req, tables)
            : DungeonManager.inst().getChallenge(req, tables)
    const dungeonId =
        'dungeonId' in req ? req.dungeonId : tables.TowerNodeTemplate.find(row => row.Id === req.nodeId)?.DungeonId
    return (
        SaveManager.inst().query(save =>
            dungeonId && save.DungeonBattleMap[dungeonId] && ('dungeonId' in req || save.Tower.NodeIds.length)
                ? query()
                : undefined
        ) ?? SaveManager.inst().mutate(query)
    )
}

/**
 * 获取玩法进度. 首次查询默认解锁第 1 层.
 */
export function getProgress({type}: GetDungeonProgressReq): Result<DungeonData> {
    const query = () => DungeonManager.inst().getProgress({type})
    return (
        SaveManager.inst().query(save => (save.DungeonMap[type] ? query() : undefined)) ??
        SaveManager.inst().mutate<DungeonData>(query)
    )
}

/**
 * 一次提交整组战斗, 体力及奖励. 回放数据不写入存档.
 */
export function adventure(req: AdventureReq, tables: DungeonTables, combat?: CombatTables) {
    return SaveManager.inst().mutate<AdventureResp & {response: ReturnType<typeof adventureResponse>}>(() => {
        const next = DataManager.inst().save
        const firstId = next.NextInstanceId
        const run = (): Result<AdventureResp> & {rewards?: RewardInfo[]} => {
            const tower = TowerManager.inst()
            const dungeon = DungeonManager.inst()
            if ('generateRoute' in req) return tower.generateLevel(tables)
            if ('nodeId' in req) return tower.runCurrent(req, tables, combat)
            if ('count' in req) return dungeon.sweep(req, tables)
            return dungeon.run(req, tables, combat)
        }
        const result = run()
        if (!result.success) return result
        const response = adventureResponse(next, req, tables, result.data, firstId, result.rewards ?? [])
        return {...result, data: {...result.data, response}}
    })
}

/**
 * 从本次事务生成结算快照, 保留连续战斗的完整战报.
 */
function adventureResponse(
    save: SaveData,
    req: AdventureReq,
    tables: DungeonTables,
    data: AdventureResp,
    firstId: number,
    rewards: RewardInfo[]
): RunDungeonResp | SweepDungeonResp | RunTowerNodeResp | TowerResp {
    if ('generateRoute' in req) return structuredClone(save.Tower)
    const Reward = getIssuedReward(
        save,
        firstId,
        rewards.flatMap(row => row.entries),
        true
    )
    const Series: CombatSeriesResp = {
        CompletedCount: data.battles.filter(row => row.result.PlayerWon).length,
        PlayerWon: data.won,
        TotalDuration: data.duration,
        Combats: data.battles.map(row => row.result)
    }
    const Combat = Series.Combats.at(-1)
    if ('nodeId' in req) {
        const NodeType = tables.TowerNodeTemplate.find(row => row.Id === req.nodeId)!.Type
        return {Combat: Combat ?? null, NodeType, Series, Reward, Tower: structuredClone(save.Tower)}
    }
    const type = tables.DungeonTemplate.find(row => row.Id === req.dungeonId)!.Type
    const progress = save.DungeonMap[type]!
    if ('count' in req) {
        return {
            Count: req.count,
            RewardMultiplier: data.rewardMultiplier!,
            BestDuration: progress.BestDurationMap[req.dungeonId]!,
            Reward,
            Daily: structuredClone(save.Daily)
        }
    }
    return {
        Combat: Combat!,
        Series,
        Reward,
        Progress: structuredClone(progress),
        Challenge: getChallengePreview(save.DungeonBattleMap[req.dungeonId]!)
    }
}

/**
 * 结算前校验全部奖励配置.
 */
export function validateRewardData(ids: number[]) {
    for (const id of ids) {
        if (!id) continue
        const result = RewardManager.inst().preview({rewardId: id})
        if (!result.success) return result
    }
}

/**
 * 发放奖励并汇总本次冒险结果.
 */
export function complete(
    ids: number[],
    times: number,
    message: string,
    series: Omit<AdventureResp, 'message'> = {battles: [], won: true, duration: 0}
) {
    const rewards: RewardInfo[] = []
    const totals = new Map<string, number>()
    const payable = ids.filter(Boolean)
    for (let i = 0; payable.length && i < times; i++) {
        for (const id of payable) {
            const result = RewardManager.inst().receive({rewardId: id})
            if (!result.success) return result
            rewards.push(result.reward!)
            for (const entry of result.reward!.entries) {
                totals.set(entry.name, (totals.get(entry.name) ?? 0) + entry.count)
            }
        }
    }
    if (totals.size) message += '，获得 ' + [...totals].map(([name, count]) => name + ' × ' + count).join('、')
    return {success: true as const, data: {...series, message}, rewards}
}

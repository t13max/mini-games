import {getIssuedReward} from '../reward/RewardResult.ts'
import {getChallengePreview} from './DungeonChallenge.ts'
import {AdventureAction} from '../../defines/GameplayActions.ts'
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
import {gameplay} from '../../service/GameplayService.ts'
import type {Result} from '../../service/Result.ts'
import {DungeonManager} from './DungeonManager.ts'
import {TowerManager} from '../tower/TowerManager.ts'
import type {CombatTables} from '../../combat/CombatScenario.ts'
import type {DungeonTables} from './DungeonChallenge.ts'
import type {DungeonData, SaveData} from '../../data/Datas.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {SaveManager} from '../save/SaveManager.ts'

/**
 * 副本和爬塔进度及战斗结算. 多个玩法管理器使用同一存档事务.
 */
export class AdventureService {
    constructor(private readonly saves: SaveManager, private readonly tables: GameTables) {}

    /**
     * 查询并固定当前存档的副本敌阵. 重复预览只校验存档, 不改写时间戳.
     */
    getChallenge(req: GetDungeonChallengeReq | GetTowerNodeChallengeReq, tables: DungeonTables) {
        const query = (save: SaveData) =>
            'nodeId' in req
                ? gameplay(save, this.tables, TowerManager).getChallenge(req, tables)
                : gameplay(save, this.tables, DungeonManager).getChallenge(req, tables)
        const dungeonId =
            'dungeonId' in req ? req.dungeonId : tables.TowerNodeTemplate.find(row => row.Id === req.nodeId)?.DungeonId
        return (
            this.saves.query(save =>
                dungeonId && save.DungeonBattleMap[dungeonId] && ('dungeonId' in req || save.Tower.NodeIds.length)
                    ? query(save)
                    : undefined
            ) ?? this.saves.mutate(query)
        )
    }

    /**
     * 获取玩法进度. 首次查询默认解锁第 1 层.
     */
    getProgress({type}: GetDungeonProgressReq): Result<DungeonData> {
        const query = (save: SaveData) => gameplay(save, this.tables, DungeonManager).getProgress({type})
        return (
            this.saves.query(save => (save.DungeonMap[type] ? query(save) : undefined)) ??
            this.saves.mutate<DungeonData>(query)
        )
    }

    /**
     * 一次提交整组战斗, 体力及奖励. 回放数据不写入存档.
     */
    adventure(req: AdventureReq, tables: DungeonTables, combat?: CombatTables) {
        return this.saves.mutate<AdventureResp & {response: ReturnType<typeof adventureResponse>}>(next => {
            const firstId = next.NextInstanceId
            const run = (): Result<AdventureResp> & {rewards?: RewardInfo[]} => {
                switch (req.action) {
                    case AdventureAction.Generate:
                        return gameplay(next, this.tables, TowerManager).generateLevel(tables)
                    case AdventureAction.Tower:
                        return gameplay(next, this.tables, TowerManager).runCurrent(
                            {nodeId: req.id, seed: req.seed},
                            tables,
                            combat
                        )
                    case AdventureAction.Run:
                        return gameplay(next, this.tables, DungeonManager).run(
                            {dungeonId: req.id, seed: req.seed},
                            tables,
                            combat
                        )
                    case AdventureAction.Sweep:
                        return gameplay(next, this.tables, DungeonManager).sweep(
                            {dungeonId: req.id, count: req.count},
                            tables
                        )
                }
            }
            const result = run()
            if (!result.success) return result
            const response = adventureResponse(next, req, tables, result.data, firstId, result.rewards ?? [])
            return {...result, data: {...result.data, response}}
        })
    }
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
    if (req.action === AdventureAction.Generate) return structuredClone(save.Tower)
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
    if (req.action === AdventureAction.Tower) {
        const NodeType = tables.TowerNodeTemplate.find(row => row.Id === req.id)!.Type
        return {Combat: Combat ?? null, NodeType, Series, Reward, Tower: structuredClone(save.Tower)}
    }
    const type = tables.DungeonTemplate.find(row => row.Id === req.id)!.Type
    const progress = save.DungeonMap[type]!
    if (req.action === AdventureAction.Sweep) {
        return {
            Count: req.count,
            RewardMultiplier: data.rewardMultiplier!,
            BestDuration: progress.BestDurationMap[req.id]!,
            Reward,
            Daily: structuredClone(save.Daily)
        }
    }
    return {
        Combat: Combat!,
        Series,
        Reward,
        Progress: structuredClone(progress),
        Challenge: getChallengePreview(save.DungeonBattleMap[req.id]!)
    }
}

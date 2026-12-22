import type {
    AdventureReq,
    AdventureResp,
    CombatSeriesResp,
    RunDungeonResp,
    SweepDungeonResp
} from '../contracts/DungeonContracts.ts'
import type {RunTowerNodeResp, TowerResp} from '../contracts/TowerContracts.ts'
import type {RewardInfo} from '../contracts/RewardContracts.ts'
import type {SaveData} from '../data/Datas.ts'
import type {DungeonTables} from '../gameplay/dungeon/DungeonChallenge.ts'
import {AdventureAction} from '../defines/GameplayActions.ts'
import {FeatureRespMapper} from './FeatureRespMapper.ts'

/**
 * 从本次事务生成结算快照, 保留连续战斗的完整战报.
 */
export function adventureResponse(
    save: SaveData,
    req: AdventureReq,
    tables: DungeonTables,
    data: AdventureResp,
    firstId: number,
    rewards: RewardInfo[]
): RunDungeonResp | SweepDungeonResp | RunTowerNodeResp | TowerResp {
    if (req.action === AdventureAction.Generate) return structuredClone(save.Tower)
    const Reward = FeatureRespMapper.reward(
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
        Challenge: FeatureRespMapper.challenge(save.DungeonBattleMap[req.id]!)
    }
}

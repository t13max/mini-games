import type {AdventureAction} from '../defines/GameplayActions.ts'
import type {RunCombatResp} from './CombatContracts.ts'
import type {DailyResp} from './DailyContracts.ts'
import type {RewardResp} from './RewardContracts.ts'
import type {runCombat} from '../combat/CombatFactory.ts'
import type {ProjectileTracks} from '../combat/ProjectileModule.ts'

/**
 * 查询副本进度请求.
 */
export interface GetDungeonProgressReq {
    /**
     * 副本类型.
     */
    type: number
}

/**
 * 副本进度响应.
 */
export interface DungeonProgressResp {
    /**
     * 副本类型.
     */
    Type: number

    /**
     * 已解锁最高关卡.
     */
    UnlockedLevel: number

    /**
     * 已通关副本 ID 集合.
     */
    ClearedIds: number[]

    /**
     * 副本最佳通关时间.
     */
    BestDurationMap: Record<number, number>

    /**
     * 副本通关次数.
     */
    ClearCountMap: Record<number, number>
}

/**
 * 运行副本请求.
 */
export interface RunDungeonReq {
    /**
     * 副本模板 ID.
     */
    dungeonId: number

    /**
     * 战斗随机种子, 0 表示从存档随机源生成.
     */
    seed?: number
}

/**
 * 查询副本固定敌阵请求.
 */
export interface GetDungeonChallengeReq {
    /**
     * 副本模板 ID.
     */
    dungeonId: number
}

/**
 * 副本固定敌阵响应.
 */
export interface DungeonChallengeResp {
    /**
     * 副本模板 ID.
     */
    DungeonId: number

    /**
     * 需要连续完成的战斗数量.
     */
    BattleCount: number

    /**
     * 按战斗顺序排列的敌方阵容.
     */
    Encounters: DungeonEncounterInfo[]
}

/**
 * 单场敌方阵容响应明细.
 */
export interface DungeonEncounterInfo {
    /**
     * 战斗序号, 从 1 开始.
     */
    BattleIndex: number

    /**
     * 敌方编组模板 ID.
     */
    EnemyGroupId: number

    /**
     * 敌方机制主题.
     */
    Theme: string

    /**
     * 本场敌人等级比例, 百分比.
     */
    EnemyLevelRate: number

    /**
     * 怪物模板 ID 列表.
     */
    MonsterIds: number[]
}

/**
 * 连续战斗响应.
 */
export interface CombatSeriesResp {
    /**
     * 已经执行的战斗结果.
     */
    Combats: RunCombatResp[]

    /**
     * 已经获胜的战斗数量.
     */
    CompletedCount: number

    /**
     * 玩家是否完成全部战斗.
     */
    PlayerWon: boolean

    /**
     * 全部已执行战斗的总时长.
     */
    TotalDuration: number
}

/**
 * 运行副本响应.
 */
export interface RunDungeonResp {
    /**
     * 战斗结果.
     */
    Combat: RunCombatResp

    /**
     * 连续战斗结果.
     */
    Series: CombatSeriesResp

    /**
     * 本存档固定的敌方阵容.
     */
    Challenge: DungeonChallengeResp

    /**
     * 结算奖励.
     */
    Reward: RewardResp

    /**
     * 结算后的副本进度.
     */
    Progress: DungeonProgressResp
}

/**
 * 扫荡副本请求.
 */
export interface SweepDungeonReq {
    /**
     * 副本模板 ID.
     */
    dungeonId: number

    /**
     * 扫荡次数.
     */
    count: number
}

/**
 * 扫荡副本响应.
 */
export interface SweepDungeonResp {
    /**
     * 扫荡次数.
     */
    Count: number

    /**
     * 每次扫荡的奖励倍率.
     */
    RewardMultiplier: number

    /**
     * 副本历史最佳通关时间.
     */
    BestDuration: number

    /**
     * 全部扫荡奖励.
     */
    Reward: RewardResp

    /**
     * 扫荡后的每日状态.
     */
    Daily: DailyResp
}

/**
 * 副本挑战, 扫荡和主线塔节点操作.
 */
export type AdventureReq =
    | {action: AdventureAction.Generate}
    | ({action: AdventureAction.Run | AdventureAction.Tower} & {id: number; seed?: number})
    | ({action: AdventureAction.Sweep} & {id: number; count: number})

/**
 * 战报只供本次展示, 存档保留通关进度和奖励.
 */
export interface AdventureResp extends BattleSeriesResp {
    /**
     * 结算说明.
     */
    message: string

    /**
     * 扫荡奖励倍率.
     */
    rewardMultiplier?: number
}

/**
 * 保存本场战报和回放轨迹, 回放不重复模拟和结算.
 */
export interface BattleInfo {
    /**
     * 本场战斗结果.
     */
    result: ReturnType<typeof runCombat>

    /**
     * 弹道轨迹.
     */
    tracks: ProjectileTracks

    /**
     * 增益层数记录.
     */
    stacks: Map<number, {buffId: number; count: number}>

    /**
     * 各单位装备说明.
     */
    equipment: string[]
}

/**
 * 连续战斗结束后交给玩法结算的结果.
 */
export interface BattleSeriesResp {
    /**
     * 按出战顺序排列的战斗.
     */
    battles: BattleInfo[]

    /**
     * 战斗总耗时.
     */
    duration: number

    /**
     * 是否全部获胜.
     */
    won: boolean
}

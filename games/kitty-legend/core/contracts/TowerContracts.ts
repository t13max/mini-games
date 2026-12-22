import type {TowerNodeType} from '../defines/GameplayEnums.ts'
import type {RunCombatResp} from './CombatContracts.ts'
import type {RewardResp} from './RewardContracts.ts'
import type {CombatSeriesResp} from './DungeonContracts.ts'

/**
 * 查询塔进度请求.
 */
export interface GetTowerReq {}

/**
 * 生成塔层请求.
 */
export interface GenerateTowerReq {}

/**
 * 运行当前塔节点请求.
 */
export interface RunTowerNodeReq {
    /**
     * 选择的节点 ID.
     */
    nodeId: number

    /**
     * 战斗随机种子, 0 表示从存档随机源生成.
     */
    seed?: number
}

/**
 * 查询当前塔节点固定敌阵请求.
 */
export interface GetTowerNodeChallengeReq {
    /**
     * 塔节点 ID.
     */
    nodeId: number
}

/**
 * 塔进度响应.
 */
export interface TowerResp {
    /**
     * 当前层.
     */
    Level: number

    /**
     * 当前层可选节点 ID 集合.
     */
    NodeIds: number[]

    /**
     * 已选择节点 ID 历史.
     */
    SelectedNodeIds: number[]

    /**
     * 已经领取首通奖励的节点 ID 集合.
     */
    FirstClearedNodeIds: number[]
}

/**
 * 塔节点执行响应.
 */
export interface RunTowerNodeResp {
    /**
     * 节点类型.
     */
    NodeType: TowerNodeType

    /**
     * 战斗结果, 奖励节点为空.
     */
    Combat: RunCombatResp | null

    /**
     * 连续战斗结果, 奖励节点为空结果.
     */
    Series: CombatSeriesResp

    /**
     * 节点奖励.
     */
    Reward: RewardResp

    /**
     * 执行后的塔进度.
     */
    Tower: TowerResp
}

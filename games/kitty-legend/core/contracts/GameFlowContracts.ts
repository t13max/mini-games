import type {CombatReportResp} from './CombatReportContracts.ts'
import type {RewardResp} from './RewardContracts.ts'

/**
 * 启动副本场景战斗请求.
 */
export interface StartDungeonSceneReq {
    /**
     * 副本模板 ID.
     */
    DungeonId: number

    /**
     * 战斗随机种子, 0 表示使用存档随机源.
     */
    Seed: number
}

/**
 * 启动塔节点场景战斗请求.
 */
export interface StartTowerSceneReq {
    /**
     * 塔节点模板 ID.
     */
    NodeId: number

    /**
     * 战斗随机种子, 0 表示使用存档随机源.
     */
    Seed: number
}

/**
 * 准备结构化战报回放请求.
 */
export interface PrepareCombatReplayReq {
    /**
     * 需要播放的结构化战报.
     */
    Report: CombatReportResp

    /**
     * 战斗结束后返回的场景名称.
     */
    ReturnScene: string
}

/**
 * 查询场景战斗结算请求.
 */
export interface GetSceneCombatResultReq {}

/**
 * 领取并清理场景战斗结算请求.
 */
export interface TakeSceneCombatResultReq {}

/**
 * 场景战斗结算响应.
 */
export interface SceneCombatResultResp {
    /**
     * 是否存在可展示的结算.
     */
    Available: boolean

    /**
     * 战斗是否胜利.
     */
    Victory: boolean

    /**
     * 结算标题.
     */
    Title: string

    /**
     * 本次获得的奖励.
     */
    Reward: RewardResp
}

/**
 * 返回主城请求.
 */
export interface ReturnToCityReq {}

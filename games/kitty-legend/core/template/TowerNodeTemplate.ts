import {TemplateBase} from './TemplateBase.ts'

/**
 * 塔节点模板.
 */
export class TowerNodeTemplate extends TemplateBase {
    /**
     * 节点类型.
     */
    Type = 0

    /**
     * 战斗副本 ID.
     */
    DungeonId = 0

    /**
     * 直接奖励 ID.
     */
    RewardId = 0

    /**
     * 节点首通额外奖励 ID.
     */
    FirstClearRewardId = 0
}

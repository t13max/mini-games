import {TemplateBase} from './TemplateBase.ts'

/**
 * 副本模板.
 */
export class DungeonTemplate extends TemplateBase {
    /**
     * 副本类型.
     */
    Type = 0

    /**
     * 关卡序号.
     */
    Level = 0

    /**
     * 怪物 ID 列表.
     */
    MonsterIds: number[] = []

    /**
     * 本次挑战需要连续完成的战斗数量.
     */
    BattleCount = 1

    /**
     * 本副本可抽取的敌方编组 ID.
     */
    EnemyGroupIds: number[] = []

    /**
     * 敌方编组抽取权重, 与敌方编组 ID 一一对应.
     */
    EnemyGroupWeights: number[] = []

    /**
     * 各场战斗的敌人等级比例, 百分比.
     */
    EnemyLevelRates: number[] = []

    /**
     * 胜利奖励 ID.
     */
    RewardId = 0

    /**
     * 首通额外奖励 ID.
     */
    FirstClearRewardId = 0

    /**
     * 最大上阵数量.
     */
    FormationLimit = 5

    /**
     * 进入副本消耗的体力.
     */
    StaminaCost = 0

    /**
     * 解锁副本所需通关的主线层数, 0 表示不限制.
     */
    RequiredTowerLevel = 0

    /**
     * 每次扫荡的基础奖励次数.
     */
    SweepBaseRewardCount = 1

    /**
     * 每增加多少层额外获得一次扫荡奖励.
     */
    SweepLevelStep = 1

    /**
     * 触发快速通关奖励的时间, 0 表示不启用.
     */
    SweepFastDuration = 0

    /**
     * 快速通关额外奖励次数.
     */
    SweepFastBonusCount = 0

    /**
     * 描述.
     */
    Desc = ''
}

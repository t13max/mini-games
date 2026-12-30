/**
 * 技能效果目标选择规则.
 */
export enum TargetSelectorType {
    /**
     * 沿用调用技能时传入的目标.
     */
    Original = 0,

    /**
     * 技能释放者自身.
     */
    Self = 1,

    /**
     * 最近的敌方单位.
     */
    NearestEnemy = 2,

    /**
     * 全部敌方单位.
     */
    AllEnemies = 3,

    /**
     * 释放者周围的敌方单位.
     */
    EnemiesAroundSelf = 4,

    /**
     * 原始目标周围的敌方单位.
     */
    EnemiesAroundTarget = 5,

    /**
     * 释放者前方锥形范围内的敌方单位.
     */
    EnemiesInCone = 6,

    /**
     * 释放者前方直线范围内的敌方单位.
     */
    EnemiesInLine = 7,

    /**
     * 全部友方单位.
     */
    AllAllies = 8,

    /**
     * 释放者周围的友方单位.
     */
    AlliesAroundSelf = 9,

    /**
     * 生命比例最低的友方单位.
     */
    LowestHpAlly = 10,

    /**
     * 随机敌方单位.
     */
    RandomEnemy = 11,

    /**
     * 距离最远的敌方单位.
     */
    FurthestEnemy = 12,

    /**
     * 已经阵亡的友方单位.
     */
    DeadAlly = 13,

    /**
     * 确定性随机选择友方单位, 不包含释放者.
     */
    RandomAllies = 14,

    /**
     * 按距离选择多个最近敌方单位.
     */
    NearestEnemies = 15,

    /**
     * 按距离选择原始目标之外的多个最近敌方单位.
     */
    NearestEnemiesExceptOriginal = 16,

    /**
     * 事件触发单位.
     */
    TriggerGenerator = 17,

    /**
     * 按距离选择友方单位, 不包含释放者.
     */
    NearestAllies = 18,

    /**
     * 原始目标中的 Boss 单位.
     */
    OriginalBoss = 19,

    /**
     * 拥有指定 Buff 模板的敌方单位, ImpactTemplate.Param5 为 BuffTemplate ID.
     */
    EnemiesWithBuff = 20,

    /**
     * 原始目标在前, 其余敌方单位按 ID 排序在后.
     */
    OriginalThenAllEnemies = 21,

    /**
     * 拥有指定 Buff 模板的友方单位, ImpactTemplate.Param5 为 BuffTemplate ID.
     */
    AlliesWithBuff = 22,

    /**
     * 生命上限最低的友军, 上限相同时按单位编号选择.
     */
    LowestMaxHpAlly = 23,

    /**
     * 原目标当前位置周围的友军, 包括以阵亡位置为中心的效果.
     */
    AlliesAroundTarget = 24
}

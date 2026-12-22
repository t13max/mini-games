/**
 * Buff 效果的影响类型
 */
export enum BuffAffectType {
    /**
     * 跳过出手
     */
    SkipAction = 1,

    /**
     * 只允许平A
     */
    OnlyCommonAttack = 2,

    /**
     * 不受伤害
     */
    IgnoreAllDamage = 3,

    /**
     * 嘲讽, 只能普攻攻击给自己施放嘲讽的单位
     */
    Spoof = 4,

    /**
     * 暴击率影响, 必暴击
     */
    CriticalMustBe = 5,

    /**
     * 暴击率影响, 必不暴击
     */
    CriticalMustNotBe = 6,

    /**
     * 不死不灭(保1血)
     */
    Immortal = 7,

    /**
     * 拉条免疫
     */
    IgnoreMoveBarForward = 8,

    /**
     * 退条免疫
     */
    IgnoreMoveBarBackward = 9,

    /**
     * 忘却 被动技能无效
     */
    Forget = 10,

    /**
     * 禁疗
     */
    CannotCure = 11
}

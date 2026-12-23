/**
 * 战斗使用的 Buff 条件类型.
 */
export enum ConditionType {
    /**
     * 立即满足.
     */
    Direct = 0,

    /**
     * 持续指定秒数.
     */
    Time = 1,

    /**
     * 数值耗尽.
     */
    Value = 2,

    /**
     * 次数耗尽.
     */
    Count = 3,

    /**
     * 拥有指定类型 ID 的 BuffEffect.
     */
    BuffEffect = 4,

    /**
     * 当前生命比例满足阈值.
     */
    HpRateState = 5,

    /**
     * 自身行动结束.
     */
    ActionEnd = 10,

    /**
     * 自身属性满足比较条件.
     */
    Attribute = 11,

    /**
     * 自身造成暴击.
     */
    Critical = 12,

    /**
     * 自身受到伤害.
     */
    BeDamage = 13,

    /**
     * 自身死亡.
     */
    UnitDead = 14,

    /**
     * 自身 Buff 被驱散.
     */
    BuffBreak = 15,

    /**
     * 自身造成伤害.
     */
    DealDamage = 16,

    /**
     * 自身护盾破碎.
     */
    ShieldBreak = 17,

    /**
     * 固定间隔.
     */
    Interval = 18,

    /**
     * 自身生命比例跨越阈值.
     */
    HpRate = 19,

    /**
     * 自身成功闪避.
     */
    Dodge = 20,

    /**
     * 自身造成或受到治疗.
     */
    Heal = 21,

    /**
     * 自身成功处决目标.
     */
    ExecuteSuccess = 22,

    /**
     * 自身通用层数发生变化.
     */
    StackChanged = 23,

    /**
     * 战斗完成全部单位初始化后开始.
     */
    CombatStarted = 24,

    /**
     * 一次性死亡保护被消耗.
     */
    DeathProtectionConsumed = 25,

    /**
     * 自身复活完成.
     */
    Respawned = 26,

    /**
     * 脱离受伤状态后按间隔触发.
     */
    OutOfCombatInterval = 27,

    /**
     * 自身完成击杀或助攻.
     */
    KillAssist = 28,

    /**
     * 自身受到的单次伤害被上限保护.
     */
    DamageCapped = 29,

    /**
     * 自身需要结算一次攻击特效.
     */
    AttackEffect = 30
}

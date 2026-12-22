/**
 * 战斗提示类型.
 */
export enum TipsType {
    /**
     * 默认
     */
    Default = 0,

    /**
     * 拉条
     */
    MoveBarUp = 1,

    /**
     * 协同攻击!
     */
    Cooperation = 2,

    /**
     * 邀请协同
     */
    InviteCooperation = 3,

    /**
     * 反击
     */
    StrikeBack = 4,

    /**
     * 吸血
     */
    Vampire = 5,

    /**
     * 连击!
     */
    Carom = 6,

    /**
     * 分摊伤害tips
     */
    SharedDamage = 7,

    /**
     * XXX
     */
    Unknown = 8,

    /**
     * 冷却增加
     */
    CooldownUp = 9,

    /**
     * 冷却减少
     */
    CooldownDown = 10,

    /**
     * 护盾破碎
     */
    ShieldBreak = 11,

    /**
     * 护盾阻挡
     */
    ShieldBlock = 12,

    /**
     * 抵制debuff
     */
    BuffResistBad = 13,

    /**
     * 抵制增益buff
     */
    BuffResistGood = 14,

    /**
     * 不受伤害
     */
    IgnoreAllDamage = 15,

    /**
     * 不死
     */
    Immortal = 16,

    /**
     * 限制伤害
     */
    DamageCeiling = 17,

    /**
     * 重生
     */
    UnitRespawn = 18,

    /**
     * 强制死亡
     */
    UnitForceDead = 19,

    /**
     * 死亡
     */
    UnitDead = 20,

    /**
     * buff转移
     */
    BuffMigrate = 21,

    /**
     * buff挂上
     */
    BuffAdd = 22,

    /**
     * buff的life增加
     */
    BuffLifeUp = 23,

    /**
     * buff的life减少
     */
    BuffLifeDown = 24,

    /**
     * 强制行动
     */
    ForceAction = 25,

    /**
     * 反伤
     */
    Backlash = 26,

    /**
     * 受到持续伤害
     */
    Dot = 27,

    /**
     * 退条
     */
    MoveBarDown = 28,

    /**
     * 忘却
     */
    Forget = 29,

    /**
     * 禁疗
     */
    CannotCure = 30
}

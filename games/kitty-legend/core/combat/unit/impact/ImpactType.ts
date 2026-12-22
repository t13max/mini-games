/**
 * Impact 类型.
 */
export enum ImpactType {
    /**
     * 攻击.
     */
    Attack = 1,

    /**
     * 附加增益.
     */
    Buff = 2,

    /**
     * 打断.
     */
    Breakup = 3,

    /**
     * 位移.
     */
    Move = 4,

    /**
     * 召唤.
     */
    Summon = 5,

    /**
     * 治疗.
     */
    Cure = 7,

    /**
     * 复活.
     */
    Respawn = 9,

    /**
     * 转移增益.
     */
    MigrateBuff = 11,

    /**
     * 创建领域.
     */
    Zone = 12,

    /**
     * 修改增益持续时间.
     */
    ModBuffLife = 13,

    /**
     * 处决.
     */
    Execute = 14,

    /**
     * 引爆持续伤害.
     */
    DotIgnite = 16,

    /**
     * 改变怒气.
     */
    Energy = 17,

    /**
     * 生命相关伤害.
     */
    HpDamage = 18,

    /**
     * 发射弹道.
     */
    LaunchProjectile = 19,

    /**
     * 改变层数.
     */
    Stack = 20,

    /**
     * 根据触发上下文造成伤害.
     */
    ContextDamage = 21,

    /**
     * 设置生命比例.
     */
    SetHpRate = 22,

    /**
     * 平衡生命值.
     */
    HpBalance = 23,

    /**
     * 使用触发上下文修改属性.
     */
    ContextAttribute = 24,

    /**
     * 使用触发上下文攻击.
     */
    ContextAttack = 25,

    /**
     * 触发攻击特效.
     */
    AttackEffect = 26
}

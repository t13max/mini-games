/**
 * 伤害类型. 自动类型由伤害使用的攻击属性决定.
 */
export enum DamageType {
    /**
     * 自动选择.
     */
    Auto = 0,

    /**
     * 物理伤害.
     */
    Physical = 1,

    /**
     * 魔法伤害.
     */
    Magic = 2,

    /**
     * 真实伤害.
     */
    True = 3
}

/**
 * 持续伤害流派.
 */
export enum DotType {
    /**
     * 无持续伤害.
     */
    None = 0,

    // 流血, 物理持续伤害.
    /**
     * 流血.
     */
    Bleed = 1,

    // 灼烧, 魔法持续伤害.
    /**
     * 灼烧.
     */
    Burn = 2,

    // 中毒, 无视护盾.
    /**
     * 中毒.
     */
    Poison = 3
}

/**
 * 伤害来源.
 */
export enum DamageSource {
    /**
     * 攻击.
     */
    Attack = 0,

    /**
     * 溅射.
     */
    Splash = 1,

    /**
     * 分摊.
     */
    Shared = 2,

    /**
     * 持续伤害.
     */
    Dot = 3,

    /**
     * 引爆.
     */
    Ignite = 4,

    /**
     * 反伤.
     */
    CounterWound = 5,

    /**
     * 初始生命伤害.
     */
    InitialHpDamage = 6
}

/**
 * 伤害结算模式.
 */
export enum DamageMode {
    /**
     * 普通伤害.
     */
    Normal = 'normal',

    /**
     * 处决.
     */
    Execution = 'execution',

    /**
     * 引爆.
     */
    Ignite = 'ignite',

    /**
     * 固定伤害.
     */
    Flat = 'flat',

    /**
     * 分摊伤害.
     */
    Shared = 'shared',

    /**
     * 初始生命伤害.
     */
    Initial = 'initial',

    /**
     * 反伤.
     */
    Reflect = 'reflect'
}

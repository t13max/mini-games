/**
 * 治疗数值来源.
 */
export enum CureValueSource {
    /**
     * 目标属性.
     */
    TargetAttribute = 0,

    /**
     * 施放者属性.
     */
    CasterAttribute = 1,

    /**
     * 触发值.
     */
    TriggerValue = 2,

    /**
     * 目标属性乘触发值.
     */
    TargetAttributeTimesTrigger = 3,

    /**
     * 本次施放增加的自身生命上限.
     */
    HpLimitIncrease = 4
}

/**
 * 能量数值来源.
 */
export enum EnergyValueSource {
    /**
     * 固定值.
     */
    Fixed = 0,

    /**
     * 触发值比例.
     */
    TriggerValue = 1,

    /**
     * 目标属性比例.
     */
    TargetAttribute = 2,

    /**
     * 每层固定能量乘以触发层数.
     */
    TriggerCount = 3
}

/**
 * 增益转移操作.
 */
export enum MigrateOperation {
    /**
     * 目标转给施放者.
     */
    TransferToCaster = 0,

    /**
     * 施放者转给目标.
     */
    TransferToTarget = 1,

    /**
     * 目标复制给施放者.
     */
    CopyToCaster = 2,

    /**
     * 施放者复制给目标.
     */
    CopyToTarget = 3,

    /**
     * 首目标复制给其余目标.
     */
    CopyToOthers = 4
}

/**
 * 领域作用目标.
 */
export enum ZoneTargetMode {
    /**
     * 敌方.
     */
    Enemy = 0,

    /**
     * 友方.
     */
    Ally = 1,

    /**
     * 敌我双方.
     */
    Both = 2
}

/**
 * 投射物类型.
 */
export enum ProjectileType {
    /**
     * 直线.
     */
    Linear = 1,

    /**
     * 追踪.
     */
    Tracking = 2
}

/**
 * 位移模式.
 */
export enum DisplacementMode {
    /**
     * 拉近.
     */
    Pull = 0,

    /**
     * 击退.
     */
    Knockback = 1,

    /**
     * 瞬移.
     */
    Teleport = 2,

    /**
     * 突进.
     */
    Dash = 3
}

/**
 * 驱散顺序.
 */
export enum BreakupMode {
    /**
     * 按优先级.
     */
    Priority = 1,

    /**
     * 随机.
     */
    Random = 2,

    /**
     * 按实例编号.
     */
    InstanceId = 3
}

/**
 * 持续伤害数值来源.
 */
export enum DotScaling {
    /**
     * 攻击力.
     */
    Attack = 0,

    /**
     * 魔法攻击力.
     */
    Magic = 1,

    /**
     * 最大生命百分比.
     */
    MaxHpPercent = 2,

    /**
     * 最大生命千分比.
     */
    MaxHpPerMille = 3
}

/**
 * 伤害上限来源.
 */
export enum DamageCeilingSource {
    /**
     * 固定值.
     */
    Fixed = 0,

    /**
     * 持有者属性比例.
     */
    OwnerAttribute = 1,

    /**
     * 受保护单位属性比例.
     */
    ProtectedAttribute = 2
}

/**
 * 击杀助攻关系.
 */
export enum KillAssistType {
    /**
     * 击杀.
     */
    Kill = 1,

    /**
     * 助攻.
     */
    Assist = 2
}

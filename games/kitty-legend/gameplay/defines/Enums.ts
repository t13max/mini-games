/**
 * 道具主动使用效果类型.
 */
export enum ItemUseType {

    /**
     * 不可主动使用.
     */
    None = 0,

    /**
     * 恢复体力.
     */
    Stamina = 1,

    /**
     * 具有卡池限制或最低品质的特殊抽卡券.
     */
    DrawTicket = 2
}

/**
 * 抽卡次数类型.
 */
export enum DrawType {

    /**
     * 单抽.
     */
    One = 1,

    /**
     * 十连抽.
     */
    Ten = 10
}

/**
 * 奖励内容类型.
 */
export enum RewardType {

    /**
     * 道具.
     */
    Item = 1,

    /**
     * 装备.
     */
    Equip = 2,

    /**
     * 单位.
     */
    Unit = 3,

    /**
     * 饰品.
     */
    Accessory = 4,

    /**
     * 确定属性的装备预设.
     */
    EquipPreset = 5
}

/**
 * 塔节点类型.
 */
export enum TowerNodeType {

    /**
     * 战斗节点.
     */
    Battle = 1,

    /**
     * 奖励节点.
     */
    Reward = 2
}

/**
 * 单位成长阶段.
 */
export enum UnitStage {
    /**
     * 初始.
     */
    Initial = 0,

    /**
     * 进化.
     */
    Evolved = 1,

    /**
     * 觉醒.
     */
    Awakened = 2
}

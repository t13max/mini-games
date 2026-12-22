/**
 * 角色与阵容操作.
 */
export enum RosterAction {
    /**
     * 创建角色.
     */
    CreateUnit = 'createUnit',

    /**
     * 移除角色.
     */
    RemoveUnit = 'removeUnit',

    /**
     * 升级.
     */
    Level = 'level',

    /**
     * 突破.
     */
    Stage = 'stage',

    /**
     * 升星.
     */
    Quality = 'quality',

    /**
     * 提升命座.
     */
    Constellation = 'constellation',

    /**
     * 设置重复数量.
     */
    Duplicate = 'duplicate',

    /**
     * 转换重复角色.
     */
    Convert = 'convert',

    /**
     * 合成.
     */
    Compose = 'compose',

    /**
     * 布阵.
     */
    Formation = 'formation',

    /**
     * 召唤.
     */
    Draw = 'draw'
}

/**
 * 背包操作.
 */
export enum InventoryAction {
    /**
     * 增加道具.
     */
    AddItem = 'addItem',

    /**
     * 消耗道具.
     */
    ConsumeItem = 'consumeItem',

    /**
     * 使用道具.
     */
    UseItem = 'useItem'
}

/**
 * 装备与饰品操作.
 */
export enum EquipmentAction {
    /**
     * 创建装备.
     */
    Create = 'create',

    /**
     * 创建预设装备.
     */
    Preset = 'preset',

    /**
     * 创建饰品.
     */
    CreateAccessory = 'createAccessory',

    /**
     * 穿戴装备.
     */
    Equip = 'equip',

    /**
     * 按槽位卸下装备.
     */
    Unequip = 'unequip',

    /**
     * 佩戴饰品.
     */
    WearAccessory = 'wearAccessory',

    /**
     * 摘下饰品.
     */
    TakeOffAccessory = 'takeOffAccessory',

    /**
     * 强化装备.
     */
    Enhance = 'enhance',

    /**
     * 移除装备.
     */
    Remove = 'remove',

    /**
     * 移除饰品.
     */
    RemoveAccessory = 'removeAccessory'
}

/**
 * 副本与爬塔操作.
 */
export enum AdventureAction {
    /**
     * 生成路线.
     */
    Generate = 'generate',

    /**
     * 挑战副本.
     */
    Run = 'run',

    /**
     * 挑战塔节点.
     */
    Tower = 'tower',

    /**
     * 扫荡副本.
     */
    Sweep = 'sweep'
}

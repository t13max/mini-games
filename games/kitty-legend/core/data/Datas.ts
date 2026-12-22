/**
 * 完整游戏存档.
 */
export interface SaveData {
    /**
     * 存档格式版本.
     */
    Version: number

    /**
     * 存档名称.
     */
    Name: string

    /**
     * 随机种子.
     */
    Seed: number

    /**
     * 通用随机序号.
     */
    RandomCount: number

    /**
     * 下一个实例 ID.
     */
    NextInstanceId: number

    /**
     * 创建时间戳.
     */
    CreateAt: number

    /**
     * 更新时间戳.
     */
    UpdateAt: number

    /**
     * 是否无限资源.
     */
    Unlimited: boolean

    /**
     * 是否无尽模式.
     */
    Endless: boolean

    /**
     * 是否启用付费规则.
     */
    ChargeMoney: boolean

    /**
     * 当前抽卡池 ID.
     */
    DrawPoolId: number

    /**
     * 单位实例集合.
     */
    UnitMap: Record<number, UnitData>

    /**
     * 装备实例集合.
     */
    EquipMap: Record<number, EquipData>

    /**
     * 饰品实例集合.
     */
    AccessoryMap: Record<number, AccessoryData>

    /**
     * 道具数量集合.
     */
    ItemMap: Record<number, number>

    /**
     * 各玩法布阵集合.
     */
    FormationMap: Record<number, FormationData>

    /**
     * 各类型副本进度.
     */
    DungeonMap: Record<number, DungeonData>

    /**
     * 各副本在本存档内固定的战斗编组.
     */
    DungeonBattleMap: Record<number, DungeonBattleData>

    /**
     * 商店数据.
     */
    Shop: ShopData

    /**
     * 抽卡数据.
     */
    Draw: DrawData

    /**
     * 塔数据.
     */
    Tower: TowerData

    /**
     * 每日数据.
     */
    Daily: DailyData

    /**
     * 玩家流程数据.
     */
    PlayerProgress: PlayerProgressData
}

/**
 * 单位存档实体.
 */
export interface UnitData {
    /**
     * 实例 ID.
     */
    Id: number

    /**
     * 单位模板 ID.
     */
    TemplateId: number

    /**
     * 等级.
     */
    Level: number

    /**
     * 额外品质等级.
     */
    Quality: number

    /**
     * 命座等级.
     */
    Constellation: number

    /**
     * 可用于提升命座的重复角色数量.
     */
    DuplicateCount: number

    /**
     * 养成阶段, 0 为初始, 1 为进化, 2 为觉醒.
     */
    Stage: number

    /**
     * 装备槽位与装备实例 ID 的映射.
     */
    EquipIdMap: Record<number, number>

    /**
     * 饰品实例 ID 集合.
     */
    AccessoryIds: number[]
}

/**
 * 装备存档实体.
 */
export interface EquipData {
    /**
     * 实例 ID.
     */
    Id: number

    /**
     * 装备模板 ID.
     */
    TemplateId: number

    /**
     * 强化等级.
     */
    Level: number

    /**
     * 主属性键.
     */
    MainAttrKey: number

    /**
     * 装备掉落时生成的基础属性.
     */
    Attrs: Record<number, number>

    /**
     * 已经获得强化的次属性键.
     */
    EnhancedSubAttrKeys: number[]
}

/**
 * 饰品存档实体.
 */
export interface AccessoryData {
    /**
     * 实例 ID.
     */
    Id: number

    /**
     * 饰品模板 ID.
     */
    TemplateId: number
}

/**
 * 布阵存档实体.
 */
export interface FormationData {
    /**
     * 玩法类型.
     */
    Type: number

    /**
     * 位置与单位实例 ID 的映射.
     */
    Teams: FormationTeamData[]
}

/**
 * 单支队伍存档实体.
 */
export interface FormationTeamData {
    /**
     * 队伍序号, 从 1 开始.
     */
    TeamIndex: number

    /**
     * 位置与单位实例 ID 的映射.
     */
    UnitIdMap: Record<number, number>
}

/**
 * 副本固定战斗编组存档实体.
 */
export interface DungeonBattleData {
    /**
     * 副本模板 ID.
     */
    DungeonId: number

    /**
     * 按战斗顺序保存的敌方阵容.
     */
    Encounters: DungeonEncounterData[]
}

/**
 * 单场固定敌方阵容存档实体.
 */
export interface DungeonEncounterData {
    /**
     * 战斗序号, 从 1 开始.
     */
    BattleIndex: number

    /**
     * 敌方编组模板 ID.
     */
    EnemyGroupId: number

    /**
     * 敌方机制主题.
     */
    Theme: string

    /**
     * 本场敌人等级比例, 百分比.
     */
    EnemyLevelRate: number

    /**
     * 固定的怪物模板 ID 列表.
     */
    MonsterIds: number[]
}

/**
 * 商品存档实体.
 */
export interface ProductData {
    /**
     * 商店槽位.
     */
    Index: number

    /**
     * 商品模板 ID.
     */
    TemplateId: number

    /**
     * 剩余购买次数.
     */
    Count: number

    /**
     * 是否锁定.
     */
    Lock: boolean

    /**
     * 价格比例, 万分比.
     */
    PriceRate: number
}

/**
 * 商店存档实体.
 */
export interface ShopData {
    /**
     * 已刷新次数.
     */
    RefreshCount: number

    /**
     * 当日主动刷新次数.
     */
    DailyRefreshCount: number

    /**
     * 商店随机序号.
     */
    RollCount: number

    /**
     * 槽位商品集合.
     */
    ProductMap: Record<number, ProductData>

    /**
     * 当天各商品模板的购买数量.
     */
    DailyBuyCountMap: Record<number, number>
}

/**
 * 副本进度实体.
 */
export interface DungeonData {
    /**
     * 副本类型.
     */
    Type: number

    /**
     * 已解锁的最高关卡.
     */
    UnlockedLevel: number

    /**
     * 已通关副本 ID 集合.
     */
    ClearedIds: number[]

    /**
     * 副本最佳通关时间.
     */
    BestDurationMap: Record<number, number>

    /**
     * 副本累计通关次数.
     */
    ClearCountMap: Record<number, number>
}

/**
 * 抽卡计数实体.
 */
export interface DrawData {
    /**
     * 各卡池抽卡进度.
     */
    PoolMap: Record<number, DrawPoolData>
}

/**
 * 单个卡池抽卡计数实体.
 */
export interface DrawPoolData {
    /**
     * 总抽取次数.
     */
    TotalCount: number

    /**
     * 距离四星保底的抽数.
     */
    FourStarPityCount: number

    /**
     * 距离五星保底的抽数.
     */
    FiveStarPityCount: number
}

/**
 * 塔进度实体.
 */
export interface TowerData {
    /**
     * 当前层.
     */
    Level: number

    /**
     * 当前层可选择的节点 ID.
     */
    NodeIds: number[]

    /**
     * 已经选择并完成的节点 ID 历史.
     */
    SelectedNodeIds: number[]

    /**
     * 已经领取首通奖励的塔节点 ID.
     */
    FirstClearedNodeIds: number[]
}

/**
 * 每日玩法存档实体.
 */
export interface DailyData {
    /**
     * 当前游戏日.
     */
    Day: number

    /**
     * 当前体力.
     */
    Stamina: number

    /**
     * 已经领取签到奖励的游戏日.
     */
    SignedDays: number[]
}

/**
 * 玩家流程存档实体.
 */
export interface PlayerProgressData {
    /**
     * 是否已经选择开局角色.
     */
    StarterSelected: boolean

    /**
     * 开局选择获得的单位实例 ID.
     */
    StarterUnitId: number

    /**
     * 礼包购买订单序号.
     */
    NextOrderId: number

    /**
     * 已完成的礼包购买订单.
     */
    GiftPackOrders: GiftPackOrderData[]

    /**
     * 已完成的充值订单.
     */
    RechargeOrders: RechargeOrderData[]
}

/**
 * 礼包购买订单实体.
 */
export interface GiftPackOrderData {
    /**
     * 订单 ID.
     */
    OrderId: number

    /**
     * 礼包 ID.
     */
    GiftPackId: number

    /**
     * 创建时间戳.
     */
    CreateAt: number
}

/**
 * 充值订单实体.
 */
export interface RechargeOrderData {
    /**
     * 订单 ID.
     */
    OrderId: number

    /**
     * 充值商品 ID.
     */
    RechargeId: number

    /**
     * 创建时间戳.
     */
    CreateAt: number
}

/**
 * 存档摘要.
 */
export interface SaveLiteData {
    /**
     * 存档格式版本.
     */
    Version: number

    /**
     * 存档名称.
     */
    Name: string

    /**
     * 更新时间戳.
     */
    UpdateAt: number

    /**
     * 创建时间戳.
     */
    CreateAt: number
}

/**
 * 道具数量实体.
 */
export interface ItemData {
    /**
     * 道具模板 ID.
     */
    Id: number

    /**
     * 数量.
     */
    Count: number
}

/**
 * 一次发放产生的奖励结果.
 */
export interface RewardData {
    /**
     * 道具奖励.
     */
    Items: ItemData[]

    /**
     * 单位奖励.
     */
    Units: UnitData[]

    /**
     * 装备奖励.
     */
    Equips: EquipData[]

    /**
     * 饰品奖励.
     */
    Accessories: AccessoryData[]
}

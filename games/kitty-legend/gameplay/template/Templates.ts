import {TemplateBase} from '../../framework/template/TemplateBase.ts'

/**
 * 饰品模板.
 */
export class AccessoryTemplate extends TemplateBase {

    /**
     * 饰品效果 ID 列表.
     */
    EffectIds: number[] = []

    /**
     * 饰品提供的属性.
     */
    Attrs = ''

    /**
     * 饰品名称.
     */
    Name = ''

    /**
     * 饰品描述.
     */
    Desc = ''
}

/**
 * buff效果模板
 */
export class BuffEffectTemplate extends TemplateBase {
    /**
     * 效果类型.
     */
    Effect = 0

    /**
     * 激活条件.
     */
    ActiveCondition = ''

    /**
     * 消亡条件.
     */
    DisposedCondition = ''

    /**
     * 整数参数 1.
     */
    Param1 = 0

    /**
     * 整数参数 2.
     */
    Param2 = 0

    /**
     * 整数参数 3.
     */
    Param3 = 0

    /**
     * 整数参数 4.
     */
    Param4 = 0

    /**
     * 整数参数 5.
     */
    Param5 = 0

    /**
     * 整数参数 6.
     */
    Param6 = 0

    /**
     * 持续伤害流派, 仅在持续伤害效果上使用.
     */
    Param7 = 0

    /**
     * 字符串参数 1.
     */
    Param11 = ''

    /**
     * 字符串参数 2.
     */
    Param12 = ''

    /**
     * 字符串参数 3.
     */
    Param13 = ''

    /**
     * 描述.
     */
    Desc = ''
}

/**
 * buff模板
 */
export class BuffTemplate extends TemplateBase {
    /**
     * 效果 ID 列表.
     */
    Effects: number[] = []

    /**
     * 增益或减益用途.
     */
    Purpose = 0

    /**
     * 消亡规则.
     */
    DisposedRule = 0

    /**
     * 优先级.
     */
    Priority = 0

    /**
     * 气泡提示 ID.
     */
    BubbleTipsId = 0

    /**
     * 最大层数.
     */
    MaxStack = 0

    /**
     * 是否可见.
     */
    Visible = 0

    /**
     * 是否可驱散.
     */
    CanBreak = 0

    /**
     * 替换规则.
     */
    ReplaceRule = 0

    /**
     * 互斥 Buff ID 列表.
     */
    Mutes: number[] = []

    /**
     * 描述.
     */
    Desc = ''
}

/**
 * 单位合成模板.
 */
export class ComposeTemplate extends TemplateBase {
    /**
     * 合成结果单位 ID.
     */
    ResultUnitId = 0

    /**
     * 材料单位 ID 列表.
     */
    CostUnitIds: number[] = []

    /**
     * 材料单位要求等级, 0 表示不限制.
     */
    RequiredLevel = 0

    /**
     * 材料单位要求总品质, 0 表示不限制.
     */
    RequiredQuality = 0
}

/**
 * 命座规则模板.
 */
export class ConstellationTemplate extends TemplateBase {
    /**
     * 单位 ID, 0 表示通用.
     */
    UnitId = 0

    /**
     * 命座等级.
     */
    Level = 0

    /**
     * 属性加成.
     */
    Attrs = ''

    /**
     * 战斗效果 ID 集合.
     */
    Effects: number[] = []
}

/**
 * 抽卡池单位条目模板.
 */
export class DrawEntryTemplate extends TemplateBase {
    /**
     * 所属卡池 ID.
     */
    PoolId = 0

    /**
     * 单位 ID.
     */
    UnitId = 0

    /**
     * 单位品质.
     */
    Quality = 0

    /**
     * 随机权重.
     */
    Weight = 0
}

/**
 * 抽卡池模板.
 */
export class DrawPoolTemplate extends TemplateBase {
    /**
     * 卡池名称.
     */
    Name = ''

    /**
     * 卡池描述.
     */
    Desc = ''

    /**
     * 单次抽取消耗道具 ID.
     */
    CostItemId = 0

    /**
     * 单次抽取消耗数量.
     */
    CostCount = 0

    /**
     * 默认抽卡道具不足时使用的替代道具 ID.
     */
    AlternativeCostItemId = 0

    /**
     * 单次抽取的替代道具消耗数量.
     */
    AlternativeCostCount = 0

    /**
     * 四星保底抽数.
     */
    FourStarGuarantee = 0

    /**
     * 五星保底抽数.
     */
    FiveStarGuarantee = 0

    /**
     * 卡池前多少抽优先获得未拥有角色, 0 表示不启用.
     */
    UniqueDrawCount = 0
}

/**
 * 副本模板.
 */
export class DungeonTemplate extends TemplateBase {
    /**
     * 战斗场景编号.
     */
    SceneId = 0

    /**
     * 副本类型.
     */
    Type = 0

    /**
     * 关卡序号.
     */
    Level = 0

    /**
     * 怪物 ID 列表.
     */
    MonsterIds: number[] = []

    /**
     * 本次挑战需要连续完成的战斗数量.
     */
    BattleCount = 1

    /**
     * 本副本可抽取的敌方编组 ID.
     */
    EnemyGroupIds: number[] = []

    /**
     * 敌方编组抽取权重, 与敌方编组 ID 一一对应.
     */
    EnemyGroupWeights: number[] = []

    /**
     * 各场战斗的敌人等级比例, 百分比.
     */
    EnemyLevelRates: number[] = []

    /**
     * 胜利奖励 ID.
     */
    RewardId = 0

    /**
     * 首通额外奖励 ID.
     */
    FirstClearRewardId = 0

    /**
     * 最大上阵数量.
     */
    FormationLimit = 5

    /**
     * 进入副本消耗的体力.
     */
    StaminaCost = 0

    /**
     * 解锁副本所需通关的主线层数, 0 表示不限制.
     */
    RequiredTowerLevel = 0

    /**
     * 每次扫荡的基础奖励次数.
     */
    SweepBaseRewardCount = 1

    /**
     * 每增加多少层额外获得一次扫荡奖励.
     */
    SweepLevelStep = 1

    /**
     * 触发快速通关奖励的时间, 0 表示不启用.
     */
    SweepFastDuration = 0

    /**
     * 快速通关额外奖励次数.
     */
    SweepFastBonusCount = 0

    /**
     * 描述.
     */
    Desc = ''
}

/**
 * 敌方编组模板.
 */
export class EnemyGroupTemplate extends TemplateBase {
    /**
     * 机制主题.
     */
    Theme = ''

    /**
     * 怪物模板 ID 列表.
     */
    MonsterIds: number[] = []

    /**
     * 是否允许同一单位模板重复出现, 0 表示不允许.
     */
    AllowDuplicateUnit = 0

    /**
     * 描述.
     */
    Desc = ''
}

/**
 * 装备随机词条模板.
 */
export class EquipAffixTemplate extends TemplateBase {
    /**
     * 战斗属性键.
     */
    AttrKey = 0

    /**
     * 随机最小值.
     */
    MinValue = 0

    /**
     * 随机最大值.
     */
    MaxValue = 0

    /**
     * 可以作为主属性出现的槽位.
     */
    MainSlots: number[] = []

    /**
     * 可以作为次属性出现的槽位.
     */
    SubSlots: number[] = []
}

/**
 * 装备强化规则模板.
 */
export class EquipEnhanceTemplate extends TemplateBase {
    /**
     * 强化后的目标等级.
     */
    Level = 0

    /**
     * 金币道具 ID.
     */
    CoinItemId = 0

    /**
     * 金币消耗数量.
     */
    CoinCount = 0

    /**
     * 强化材料道具 ID.
     */
    MaterialItemId = 0

    /**
     * 强化材料消耗数量.
     */
    MaterialCount = 0

    /**
     * 主属性相对基础值的累计加成, 百分比.
     */
    MainRate = 0

    /**
     * 本级是否强化一条次属性, 1 表示是.
     */
    EnhanceSubAttr = 0

    /**
     * 次属性相对基础值的加成, 百分比.
     */
    SubRate = 0
}

/**
 * 确定属性的装备预设模板.
 */
export class EquipPresetTemplate extends TemplateBase {
    /**
     * 基础装备 ID.
     */
    EquipId = 0

    /**
     * 装备等级.
     */
    Level = 0

    /**
     * 主属性键.
     */
    MainAttrKey = 0

    /**
     * 主属性值.
     */
    MainAttrValue = 0

    /**
     * 次属性配置, 格式为 AttrKey*Value.
     */
    SubAttrs = ''

    /**
     * 已经强化的次属性键.
     */
    EnhancedSubAttrKeys: number[] = []

    /**
     * 装备预设描述.
     */
    Desc = ''
}

/**
 * 装备模板
 */
export class EquipTemplate extends TemplateBase {
    /**
     * 装备槽位.
     */
    Slot = 0

    /**
     * 套装 ID, 0 表示散件.
     */
    SuitId = 0

    /**
     * 装备名称.
     */
    Name = ''

    /**
     * 装备品质.
     */
    Quality = 0

    /**
     * 装备提供的效果.
     */
    EffectIds: number[] = []

    /**
     * 装备描述.
     */
    Desc = ''
}

/**
 * 布阵规则模板.
 */
export class FormationTemplate extends TemplateBase {
    /**
     * 玩法类型.
     */
    Type = 0

    /**
     * 最大上阵数量.
     */
    MaxUnits = 5

    /**
     * 进攻方站位列表, 每项格式为 x|y|z.
     */
    AttackerPositions: string[] = []

    /**
     * 防守方站位列表, 每项格式为 x|y|z.
     */
    DefenderPositions: string[] = []
}

/**
 * 礼包模板.
 */
export class GiftPackTemplate extends TemplateBase {
    /**
     * 礼包名称.
     */
    Name = ''

    /**
     * 礼包描述.
     */
    Desc = ''

    /**
     * 购买礼包消耗的道具 ID.
     */
    CostItemId = 0

    /**
     * 购买礼包消耗的道具数量.
     */
    CostCount = 0

    /**
     * 礼包奖励 ID.
     */
    RewardId = 0
}

/**
 * Impact模板
 */
export class ImpactTemplate extends TemplateBase {
    /**
     * 效果类型.
     */
    Impact = 0

    /**
     * 触发概率, 百分比, 0 表示必定触发.
     */
    Probability = 0

    /**
     * 目标选择器.
     */
    Selector = 0

    /**
     * 目标选择的最大距离, 单位为米.
     */
    SelectRange = 0

    /**
     * 范围选择半径或直线宽度, 单位为米.
     */
    SelectRadius = 0

    /**
     * 锥形选择角度.
     */
    SelectAngle = 0

    /**
     * 最多选择目标数量, 0 表示不限制.
     */
    MaxTargets = 0

    /**
     * 整数参数 1.
     */
    Param1 = 0

    /**
     * 整数参数 2.
     */
    Param2 = 0

    /**
     * 整数参数 3.
     */
    Param3 = 0

    /**
     * 整数参数 4.
     */
    Param4 = 0

    /**
     * 整数参数 5.
     */
    Param5 = 0

    /**
     * 描述.
     */
    Desc = ''

    /**
     * 效果命中时播放的特效资源标识.
     */
    Effect = ''

    /**
     * 效果命中特效缩放.
     */
    EffectScale = 1

    /**
     * 命中音效资源键.
     */
    Sound = ''
}

/**
 * 物品模板
 */
export class ItemTemplate extends TemplateBase {
    /**
     * 物品类型.
     */
    Type = 0

    /**
     * 物品品质.
     */
    Quality = 0

    /**
     * 物品名称.
     */
    Name = ''

    /**
     * 物品描述.
     */
    Desc = ''

    /**
     * 使用效果类型, 0 表示不可主动使用.
     */
    UseType = 0

    /**
     * 主动使用效果参数, 抽卡券格式为 PoolId*MinimumQuality.
     */
    UseParams = ''
}

/**
 * 怪物模板.
 */
export class MonsterTemplate extends TemplateBase {
    /**
     * 怪物使用的单位 ID.
     */
    UnitId = 0

    /**
     * 怪物等级.
     */
    Level = 1

    /**
     * 怪物相对单位初始星级的额外星级.
     */
    Quality = 0

    /**
     * 怪物养成阶段, 0 为初始, 1 为进化, 2 为觉醒.
     */
    Stage = 0

    /**
     * 怪物装备预设 ID 集合.
     */
    EquipPresetIds: number[] = []

    /**
     * 怪物饰品 ID 集合.
     */
    AccessoryIds: number[] = []
}

/**
 * 商品模板
 */
export class ProductTemplate extends TemplateBase {
    /**
     * 购买奖励 ID.
     */
    RewardId = 0

    /**
     * 商店槽位.
     */
    Slot = 0

    /**
     * 刷新权重.
     */
    Weight = 0

    /**
     * 购买消耗道具 ID.
     */
    CostItemId = 0

    /**
     * 购买消耗数量.
     */
    CostCount = 0

    /**
     * 每次刷新后的可购买次数.
     */
    BuyCount = 1

    /**
     * 每日购买上限.
     */
    DailyBuyLimit = 1

    /**
     * 可随机到的价格比例, 万分比.
     */
    PriceRates: number[] = []

    /**
     * 价格比例对应的随机权重.
     */
    PriceRateWeights: number[] = []

    /**
     * 名称.
     */
    Name = ''

    /**
     * 描述.
     */
    Desc = ''
}

/**
 * 投射物模板
 */
export class ProjectileTemplate extends TemplateBase {
    /**
     * 名字.
     */
    Name = ''

    /**
     * 投射物类型.
     */
    Type = 0

    /**
     * 飞行速度.
     */
    Speed = 0

    /**
     * 飞行范围.
     */
    Range = 0

    /**
     * 碰撞半径.
     */
    Radius = 0

    /**
     * 存活时间, 单位为秒.
     */
    LifeTime = 0

    /**
     * 最大命中次数.
     */
    Count = 0

    /**
     * 命中触发的效果 ID 列表.
     */
    Impacts: number[] = []

    /**
     * 模型资源标识.
     */
    Model = ''

    /**
     * 模型表现缩放.
     */
    ModelScale = 1

    /**
     * 投射物命中时播放的特效资源标识.
     */
    ImpactEffect = ''

    /**
     * 投射物命中特效缩放.
     */
    ImpactEffectScale = 1

    /**
     * 弹道发射音效资源键.
     */
    LaunchSound = ''

    /**
     * 弹道命中音效资源键.
     */
    ImpactSound = ''

    /**
     * 描述.
     */
    Desc = ''
}

/**
 * 单位升级消耗模板.
 */
export class PromotionTemplate extends TemplateBase {
    /**
     * 目标等级.
     */
    Level = 0

    /**
     * 升级消耗道具 ID.
     */
    CostItemId = 0

    /**
     * 从上一等级升至目标等级的消耗数量.
     */
    CostCount = 0
}

/**
 * 品质规则模板.
 */
export class QualityRuleTemplate extends TemplateBase {
    /**
     * 总品质.
     */
    Quality = 0

    /**
     * 最高等级.
     */
    MaxLevel = 0

    /**
     * 额外属性加成, 万分比.
     */
    AttrRate = 0

    /**
     * 升星与重复角色转换使用的星辉道具 ID.
     */
    UpgradeCostItemId = 0

    /**
     * 升到当前星级消耗的道具数量, 最低星级填 0.
     */
    UpgradeCostCount = 0

    /**
     * 该初始星级的一个重复角色可转换星辉数量.
     */
    DuplicateStarshineCount = 0
}

/**
 * 充值商品模板.
 */
export class RechargeTemplate extends TemplateBase {
    /**
     * 充值商品名称.
     */
    Name = ''

    /**
     * 充值商品描述.
     */
    Desc = ''

    /**
     * 模拟支付价格, 单位为元.
     */
    Price = 0

    /**
     * 充值到账奖励 ID.
     */
    RewardId = 0
}

/**
 * 奖励模板
 */
export class RewardTemplate extends TemplateBase {
    /**
     * 随机奖励描述列表.
     */
    Random: string[] = []

    /**
     * 随机奖励权重列表.
     */
    Weights: number[] = []

    /**
     * 必得奖励描述列表.
     */
    Guaranteed: string[] = []

    /**
     * 奖励用途描述.
     */
    Desc = ''
}

/**
 * 商店全局规则模板.
 */
export class ShopRuleTemplate extends TemplateBase {
    /**
     * 主动刷新消耗的道具 ID.
     */
    RefreshCostItemId = 0

    /**
     * 每日主动刷新次数上限.
     */
    DailyRefreshLimit = 0

    /**
     * 每次主动刷新消耗的金币数量.
     */
    RefreshCosts: number[] = []
}

/**
 * 签到奖励模板.
 */
export class SignInTemplate extends TemplateBase {
    /**
     * 游戏日.
     */
    Day = 0

    /**
     * 签到奖励 ID.
     */
    RewardId = 0
}

/**
 * 技能模板
 */
export class SkillTemplate extends TemplateBase {
    /**
     * 名字.
     */
    Name = ''

    /**
     * 技能类型.
     */
    Type = 0

    /**
     * 技能效果 ID 列表.
     */
    Impacts: number[] = []

    /**
     * 普通攻击每多少次触发一次附加效果.
     */
    TriggerEvery = 0

    /**
     * 普通攻击计数触发的附加效果 ID 列表.
     */
    TriggerImpacts: number[] = []

    /**
     * 解锁主动技能时随入场挂载的自身增益, 用于维护该技能独立的计数和触发条件.
     */
    StartBuffId = 0

    /**
     * 施法时间, 单位为秒.
     */
    CastTime = 0

    /**
     * 技能冷却时间, 单位为秒.
     */
    Cooldown = 0

    /**
     * 技能释放后的后摇时间, 单位为秒.
     */
    RecoveryTime = 0

    /**
     * 描述.
     */
    Desc = ''

    /**
     * 解锁所需进化阶段.
     */
    UnlockStage = 0

    /**
     * 弹道模板 ID, 0 表示技能直接生效.
     */
    ProjectileId = 0

    /**
     * 技能释放动画类型.
     */
    AnimationType = 0

    /**
     * 技能释放动画变体.
     */
    AnimationVariant = 0

    /**
     * 技能吟唱期间播放的特效资源标识.
     */
    CastEffect = ''

    /**
     * 技能吟唱特效缩放.
     */
    CastEffectScale = 1

    /**
     * 施法音效资源键.
     */
    CastSound = ''
}

/**
 * 练习战斗的场景与对手配置.
 */
export class TrainingTemplate extends TemplateBase {
    /**
     * 副本编号.
     */
    DungeonId = 0

    /**
     * 战斗种子.
     */
    Seed = 0

    /**
     * 默认阵型.
     */
    FormationType = 0

    /**
     * 最大时长(秒).
     */
    MaxDuration = 0

    /**
     * 玩法类型.
     */
    ModeType = 0

    /**
     * 对手阵营.
     */
    FactionId = 0

    /**
     * 对手单位模板编号.
     */
    TemplateId = 0

    /**
     * 等级.
     */
    Level = 0

    /**
     * 品质.
     */
    Quality = 0

    /**
     * 命座.
     */
    Constellation = 0

    /**
     * 进阶.
     */
    Stage = 0

    /**
     * 装备预设编号列表.
     */
    EquipPresetIds: number[] = []

    /**
     * 饰品模板编号列表.
     */
    AccessoryTemplateIds: number[] = []

    /**
     * 出生位置.
     */
    Position = ''
}

/**
 * 开局自选角色模板.
 */
export class StarterUnitTemplate extends TemplateBase {
    /**
     * 可选择的单位 ID.
     */
    UnitId = 0

    /**
     * 选择角色后发放的开局奖励 ID.
     */
    RewardId = 0
}

/**
 * 套装模板
 */
export class SuitTemplate extends TemplateBase {
    /**
     * 套装名称.
     */
    Name = ''

    /**
     * 2 件套效果 ID 集合.
     */
    Pieces2: number[] = []

    /**
     * 4 件套效果 ID 集合.
     */
    Pieces4: number[] = []

    /**
     * 套装描述.
     */
    Desc = ''
}

/**
 * 生存玩法关卡模板.
 */
export class SurvivalStageTemplate extends TemplateBase {
    /**
     * 关卡持续时间, 单位为秒.
     */
    Duration = 0

    /**
     * 按执行顺序排列的波次 ID.
     */
    WaveIds: number[] = []

    /**
     * 刷怪区域中心, 格式为 x|y|z.
     */
    SpawnCenter = '0|0|0'

    /**
     * 怪物出生圆周半径.
     */
    SpawnRadius = 0
}

/**
 * 生存玩法波次模板.
 */
export class SurvivalWaveTemplate extends TemplateBase {
    /**
     * 波次开始时间, 单位为秒.
     */
    StartTime = 0

    /**
     * 波次结束时间, 单位为秒.
     */
    EndTime = 0

    /**
     * 两次刷怪之间的时间, 单位为秒.
     */
    SpawnInterval = 0

    /**
     * 本波次可刷新的怪物模板 ID.
     */
    MonsterIds: number[] = []

    /**
     * 每次刷新的怪物数量.
     */
    SpawnCount = 0

    /**
     * 本波次允许同时存活的最大敌人数.
     */
    MaxAlive = 0
}

/**
 * 塔节点模板.
 */
export class TowerNodeTemplate extends TemplateBase {
    /**
     * 节点类型.
     */
    Type = 0

    /**
     * 战斗副本 ID.
     */
    DungeonId = 0

    /**
     * 直接奖励 ID.
     */
    RewardId = 0

    /**
     * 节点首通额外奖励 ID.
     */
    FirstClearRewardId = 0
}

/**
 * 塔层模板.
 */
export class TowerTemplate extends TemplateBase {
    /**
     * 塔层.
     */
    Level = 0

    /**
     * 本层节点数量.
     */
    NodeCount = 0

    /**
     * 候选节点 ID 列表.
     */
    NodeIds: number[] = []

    /**
     * 候选节点权重.
     */
    Weights: number[] = []
}

/**
 * 单位阶段提升模板.
 */
export class UnitStageTemplate extends TemplateBase {
    /**
     * 单位 ID.
     */
    UnitId = 0

    /**
     * 要求的当前阶段.
     */
    FromStage = 0

    /**
     * 提升后的阶段.
     */
    ToStage = 0

    /**
     * 消耗道具 ID 列表.
     */
    CostItemIds: number[] = []

    /**
     * 消耗道具数量列表.
     */
    CostCounts: number[] = []
}

/**
 * 单位模板
 */
export class UnitTemplate extends TemplateBase {
    /**
     * 名字.
     */
    Name = ''

    /**
     * 战斗定位.
     */
    Role = ''

    /**
     * 星级.
     */
    Star = 1

    /**
     * 是否为 Boss, 1 表示是.
     */
    Boss = 0

    /**
     * 攻击力.
     */
    Attack = 0

    /**
     * 法力.
     */
    Magic = 0

    /**
     * 护甲.
     */
    Armor = 0

    /**
     * 魔抗.
     */
    Resist = 0

    /**
     * 生命值.
     */
    Hp = 0

    /**
     * 每秒生命回复.
     */
    HpRegen = 0

    /**
     * 攻击速度.
     */
    AttackSpeed = 0

    /**
     * 移动速度.
     */
    MoveSpeed = 0

    /**
     * 攻击力成长.
     */
    AttackGrowth = 0

    /**
     * 法力成长.
     */
    MagicGrowth = 0

    /**
     * 护甲成长.
     */
    ArmorGrowth = 0

    /**
     * 魔抗成长.
     */
    ResistGrowth = 0

    /**
     * 生命值成长.
     */
    HpGrowth = 0

    /**
     * 生命回复成长.
     */
    HpRegenGrowth = 0

    /**
     * 攻击距离.
     */
    AttackRange = 0

    /**
     * 技能 ID 列表.
     */
    Skills: number[] = []

    /**
     * 标签 ID 列表.
     */
    Labels: number[] = []

    /**
     * 模型资源标识.
     */
    Model = ''

    /**
     * 左手模型资源标识.
     */
    LeftHandModel = ''

    /**
     * 右手模型资源标识.
     */
    RightHandModel = ''

    /**
     * 单位作战形态.
     */
    CombatStyle = 0

    /**
     * 单位模型骨骼尺寸.
     */
    RigSize = 0

    /**
     * 描述.
     */
    Desc = ''
}

/**
 * 外部表名与构造器的显式对应关系, 构建压缩不会改变表名.
 */
export const templateTypes = {
    UnitTemplate,
    SkillTemplate,
    ImpactTemplate,
    ProjectileTemplate,
    BuffTemplate,
    BuffEffectTemplate,
    MonsterTemplate,
    EquipTemplate,
    ItemTemplate,
    ProductTemplate,
    PromotionTemplate,
    ComposeTemplate,
    DrawPoolTemplate,
    DungeonTemplate,
    FormationTemplate,
    TowerTemplate,
    TowerNodeTemplate,
    EquipAffixTemplate,
    EquipEnhanceTemplate,
    SuitTemplate,
    AccessoryTemplate,
    QualityRuleTemplate,
    ConstellationTemplate,
    SignInTemplate,
    StarterUnitTemplate,
    TrainingTemplate,
    EquipPresetTemplate,
    RewardTemplate,
    UnitStageTemplate,
    DrawEntryTemplate,
    GiftPackTemplate,
    RechargeTemplate,
    SurvivalStageTemplate,
    SurvivalWaveTemplate,
    EnemyGroupTemplate,
    ShopRuleTemplate
}

/**
 * 各表的行类型直接来自模板类.
 */
export type Tables = {[K in keyof typeof templateTypes]: InstanceType<(typeof templateTypes)[K]>[]}

/**
 * 可在配置管理器中查询的模板构造器.
 */
export type TemplateType = (typeof templateTypes)[keyof Tables]

const names = new Map<TemplateType, keyof Tables>()
for (const name of Object.keys(templateTypes) as (keyof Tables)[]) names.set(templateTypes[name], name)

/**
 * 查找模板的稳定外部名称.
 */
export function templateName(type: TemplateType) {
    const name = names.get(type)
    if (!name) throw Error('未注册的模板类型')
    return name
}

// 数值默认按整数解析, 空数组默认按整数列表解析. 仅声明运行时无法区分的列.
type ColumnOverrides<T> = {
    [K in keyof T as T[K] extends number | string[] ? K : never]?: T[K] extends number ? 'float' : 'string[]'
}
const overrides: {[K in keyof Tables]?: ColumnOverrides<Tables[K][number]>} = {
    UnitTemplate: {
        AttackSpeed: 'float',
        MoveSpeed: 'float',
        AttackGrowth: 'float',
        MagicGrowth: 'float',
        ArmorGrowth: 'float',
        ResistGrowth: 'float',
        HpGrowth: 'float',
        HpRegenGrowth: 'float',
        AttackRange: 'float'
    },
    SkillTemplate: {CastTime: 'float', Cooldown: 'float', RecoveryTime: 'float', CastEffectScale: 'float'},
    ImpactTemplate: {SelectRange: 'float', SelectRadius: 'float', SelectAngle: 'float', EffectScale: 'float'},
    ProjectileTemplate: {
        Speed: 'float',
        Range: 'float',
        LifeTime: 'float',
        Radius: 'float',
        ModelScale: 'float',
        ImpactEffectScale: 'float'
    },
    DungeonTemplate: {SweepFastDuration: 'float'},
    FormationTemplate: {AttackerPositions: 'string[]', DefenderPositions: 'string[]'},
    EquipAffixTemplate: {MinValue: 'float', MaxValue: 'float'},
    EquipPresetTemplate: {MainAttrValue: 'float'},
    RewardTemplate: {Random: 'string[]', Guaranteed: 'string[]'},
    SurvivalStageTemplate: {Duration: 'float', SpawnRadius: 'float'},
    SurvivalWaveTemplate: {StartTime: 'float', EndTime: 'float', SpawnInterval: 'float'}
}

/**
 * 按模板字段生成导表和运行时共用的校验规则.
 */
export const tableSchema = Object.fromEntries(
    Array.from(names, ([type, name]) => {
        const columns: Record<string, string> = {}
        for (const [field, value] of Object.entries(new type())) {
            columns[field] = typeof value === 'string' ? 'string' : Array.isArray(value) ? 'int[]' : 'int'
        }
        return [name, Object.assign(columns, overrides[name])]
    })
) as Record<keyof Tables, Record<string, string>>

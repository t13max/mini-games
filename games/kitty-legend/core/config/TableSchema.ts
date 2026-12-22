/**
 * 原版配置表的外部字段名和类型, 供校验和省略类型行时使用.
 * 增删字段时与对应的 Template 同步维护.
 */
export const tableSchema = {
    UnitTemplate: {
        Id: 'int',
        Key: 'string',
        Name: 'string',
        Role: 'string',
        Star: 'int',
        Boss: 'int',
        Attack: 'int',
        Magic: 'int',
        Armor: 'int',
        Resist: 'int',
        Hp: 'int',
        HpRegen: 'int',
        AttackSpeed: 'float',
        MoveSpeed: 'float',
        AttackGrowth: 'float',
        MagicGrowth: 'float',
        ArmorGrowth: 'float',
        ResistGrowth: 'float',
        HpGrowth: 'float',
        HpRegenGrowth: 'float',
        AttackRange: 'float',
        Skills: 'int[]',
        Labels: 'int[]',
        Model: 'string',
        Desc: 'string',
        LeftHandModel: 'string',
        RightHandModel: 'string',
        CombatStyle: 'int',
        RigSize: 'int'
    },
    SkillTemplate: {
        Id: 'int',
        Key: 'string',
        Name: 'string',
        Type: 'int',
        Impacts: 'int[]',
        TriggerEvery: 'int',
        TriggerImpacts: 'int[]',
        CastTime: 'float',
        Cooldown: 'float',
        UnlockStage: 'int',
        ProjectileId: 'int',
        Desc: 'string',
        AnimationType: 'int',
        AnimationVariant: 'int',
        RecoveryTime: 'float',
        CastEffect: 'string',
        CastEffectScale: 'float'
    },
    ImpactTemplate: {
        Id: 'int',
        Key: 'string',
        Impact: 'int',
        Probability: 'int',
        Selector: 'int',
        SelectRange: 'float',
        SelectRadius: 'float',
        SelectAngle: 'float',
        MaxTargets: 'int',
        Param1: 'int',
        Param2: 'int',
        Param3: 'int',
        Param4: 'int',
        Param5: 'int',
        Desc: 'string',
        Effect: 'string',
        EffectScale: 'float'
    },
    ProjectileTemplate: {
        Id: 'int',
        Key: 'string',
        Name: 'string',
        Type: 'int',
        Speed: 'float',
        Range: 'float',
        LifeTime: 'float',
        Radius: 'float',
        Count: 'int',
        Impacts: 'int[]',
        Model: 'string',
        Desc: 'string',
        ModelScale: 'float',
        ImpactEffect: 'string',
        ImpactEffectScale: 'float'
    },
    BuffTemplate: {
        Id: 'int',
        Key: 'string',
        Effects: 'int[]',
        Purpose: 'int',
        DisposedRule: 'int',
        Priority: 'int',
        BubbleTipsId: 'int',
        MaxStack: 'int',
        Visible: 'int',
        CanBreak: 'int',
        ReplaceRule: 'int',
        Mutes: 'int[]',
        Desc: 'string'
    },
    BuffEffectTemplate: {
        Id: 'int',
        Key: 'string',
        Effect: 'int',
        ActiveCondition: 'string',
        DisposedCondition: 'string',
        Param1: 'int',
        Param2: 'int',
        Param3: 'int',
        Param4: 'int',
        Param5: 'int',
        Param6: 'int',
        Param7: 'int',
        Param11: 'string',
        Param12: 'string',
        Param13: 'string',
        Desc: 'string'
    },
    MonsterTemplate: {
        Id: 'int',
        Key: 'string',
        UnitId: 'int',
        Level: 'int',
        Stage: 'int',
        EquipPresetIds: 'int[]',
        AccessoryIds: 'int[]',
        Quality: 'int'
    },
    EquipTemplate: {
        Id: 'int',
        Key: 'string',
        Slot: 'int',
        SuitId: 'int',
        Name: 'string',
        Quality: 'int',
        EffectIds: 'int[]',
        Desc: 'string'
    },
    ItemTemplate: {
        Id: 'int',
        Key: 'string',
        Type: 'int',
        Quality: 'int',
        Name: 'string',
        Desc: 'string',
        UseType: 'int',
        UseParams: 'string'
    },
    ProductTemplate: {
        Id: 'int',
        Key: 'string',
        RewardId: 'int',
        Slot: 'int',
        Weight: 'int',
        CostItemId: 'int',
        CostCount: 'int',
        BuyCount: 'int',
        DailyBuyLimit: 'int',
        PriceRates: 'int[]',
        PriceRateWeights: 'int[]',
        Name: 'string',
        Desc: 'string'
    },
    PromotionTemplate: {
        Id: 'int',
        Key: 'string',
        Level: 'int',
        CostItemId: 'int',
        CostCount: 'int'
    },
    ComposeTemplate: {
        Id: 'int',
        Key: 'string',
        ResultUnitId: 'int',
        CostUnitIds: 'int[]',
        RequiredLevel: 'int',
        RequiredQuality: 'int'
    },
    DrawPoolTemplate: {
        Id: 'int',
        Key: 'string',
        Name: 'string',
        Desc: 'string',
        CostItemId: 'int',
        CostCount: 'int',
        FourStarGuarantee: 'int',
        FiveStarGuarantee: 'int',
        AlternativeCostItemId: 'int',
        AlternativeCostCount: 'int',
        UniqueDrawCount: 'int'
    },
    DungeonTemplate: {
        Id: 'int',
        Key: 'string',
        Type: 'int',
        Level: 'int',
        MonsterIds: 'int[]',
        RewardId: 'int',
        FirstClearRewardId: 'int',
        FormationLimit: 'int',
        StaminaCost: 'int',
        SweepBaseRewardCount: 'int',
        SweepLevelStep: 'int',
        SweepFastDuration: 'float',
        SweepFastBonusCount: 'int',
        Desc: 'string',
        BattleCount: 'int',
        EnemyGroupIds: 'int[]',
        EnemyGroupWeights: 'int[]',
        EnemyLevelRates: 'int[]',
        RequiredTowerLevel: 'int'
    },
    FormationTemplate: {
        Id: 'int',
        Key: 'string',
        Type: 'int',
        MaxUnits: 'int',
        AttackerPositions: 'string[]',
        DefenderPositions: 'string[]'
    },
    TowerTemplate: {
        Id: 'int',
        Key: 'string',
        Level: 'int',
        NodeCount: 'int',
        NodeIds: 'int[]',
        Weights: 'int[]'
    },
    TowerNodeTemplate: {
        Id: 'int',
        Key: 'string',
        Type: 'int',
        DungeonId: 'int',
        RewardId: 'int',
        FirstClearRewardId: 'int'
    },
    EquipAffixTemplate: {
        Id: 'int',
        Key: 'string',
        AttrKey: 'int',
        MinValue: 'float',
        MaxValue: 'float',
        MainSlots: 'int[]',
        SubSlots: 'int[]'
    },
    EquipEnhanceTemplate: {
        Id: 'int',
        Key: 'string',
        Level: 'int',
        CoinItemId: 'int',
        CoinCount: 'int',
        MaterialItemId: 'int',
        MaterialCount: 'int',
        MainRate: 'int',
        EnhanceSubAttr: 'int',
        SubRate: 'int'
    },
    SuitTemplate: {
        Id: 'int',
        Key: 'string',
        Name: 'string',
        Pieces2: 'int[]',
        Pieces4: 'int[]',
        Desc: 'string'
    },
    AccessoryTemplate: {
        Id: 'int',
        Key: 'string',
        EffectIds: 'int[]',
        Attrs: 'string',
        Name: 'string',
        Desc: 'string'
    },
    QualityRuleTemplate: {
        Id: 'int',
        Key: 'string',
        Quality: 'int',
        MaxLevel: 'int',
        AttrRate: 'int',
        UpgradeCostItemId: 'int',
        UpgradeCostCount: 'int',
        DuplicateStarshineCount: 'int'
    },
    ConstellationTemplate: {
        Id: 'int',
        Key: 'string',
        UnitId: 'int',
        Level: 'int',
        Attrs: 'string',
        Effects: 'int[]'
    },
    SignInTemplate: {
        Id: 'int',
        Key: 'string',
        Day: 'int',
        RewardId: 'int'
    },
    StarterUnitTemplate: {
        Id: 'int',
        Key: 'string',
        UnitId: 'int',
        RewardId: 'int'
    },
    EquipPresetTemplate: {
        Id: 'int',
        Key: 'string',
        EquipId: 'int',
        Level: 'int',
        MainAttrKey: 'int',
        MainAttrValue: 'float',
        SubAttrs: 'string',
        EnhancedSubAttrKeys: 'int[]',
        Desc: 'string'
    },
    RewardTemplate: {
        Id: 'int',
        Key: 'string',
        Random: 'string[]',
        Weights: 'int[]',
        Guaranteed: 'string[]',
        Desc: 'string'
    },
    UnitStageTemplate: {
        Id: 'int',
        Key: 'string',
        UnitId: 'int',
        FromStage: 'int',
        ToStage: 'int',
        CostItemIds: 'int[]',
        CostCounts: 'int[]'
    },
    DrawEntryTemplate: {
        Id: 'int',
        Key: 'string',
        PoolId: 'int',
        UnitId: 'int',
        Quality: 'int',
        Weight: 'int'
    },
    GiftPackTemplate: {
        Id: 'int',
        Key: 'string',
        Name: 'string',
        Desc: 'string',
        CostItemId: 'int',
        RewardId: 'int',
        CostCount: 'int'
    },
    RechargeTemplate: {
        Id: 'int',
        Key: 'string',
        Name: 'string',
        Desc: 'string',
        Price: 'int',
        RewardId: 'int'
    },
    SurvivalStageTemplate: {
        Id: 'int',
        Key: 'string',
        Duration: 'float',
        WaveIds: 'int[]',
        SpawnCenter: 'string',
        SpawnRadius: 'float'
    },
    SurvivalWaveTemplate: {
        Id: 'int',
        Key: 'string',
        StartTime: 'float',
        EndTime: 'float',
        SpawnInterval: 'float',
        MonsterIds: 'int[]',
        SpawnCount: 'int',
        MaxAlive: 'int'
    },
    EnemyGroupTemplate: {
        Id: 'int',
        Key: 'string',
        Theme: 'string',
        MonsterIds: 'int[]',
        AllowDuplicateUnit: 'int',
        Desc: 'string'
    },
    ShopRuleTemplate: {
        Id: 'int',
        Key: 'string',
        RefreshCostItemId: 'int',
        DailyRefreshLimit: 'int',
        RefreshCosts: 'int[]'
    }
} as const

type Schema = typeof tableSchema
type Value<T> = T extends 'string' ? string : T extends 'int[]' ? number[] : T extends 'string[]' ? string[] : number
/**
 * 仅在所有列按各自声明的类型解析完成后使用此类型.
 */
export type Tables = {[K in keyof Schema]: {[F in keyof Schema[K]]: Value<Schema[K][F]>}[]}

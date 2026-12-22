/**
 * BuffEffect 类型.
 */
export enum BuffEffectType {
    /**
     * 修改属性.
     */
    Attr = 1,

    /**
     * 持续伤害.
     */
    Dot = 4,

    /**
     * 昏迷.
     */
    Coma = 5,

    /**
     * 冷却.
     */
    Cooldown = 6,

    /**
     * 防御修正.
     */
    DefMod = 8,

    /**
     * 增益抗性.
     */
    BuffResist = 10,

    /**
     * 护盾.
     */
    Shield = 11,

    /**
     * 伤害分摊.
     */
    SharedDamage = 13,

    /**
     * 沉默.
     */
    Silence = 14,

    /**
     * 真实伤害.
     */
    RealDamage = 18,

    /**
     * 必定暴击.
     */
    MakeCritical = 20,

    /**
     * 庇护.
     */
    Shelter = 21,

    /**
     * 不死.
     */
    Immortal = 22,

    /**
     * 伤害上限.
     */
    DamageCeiling = 23,

    /**
     * 根据生命修改属性.
     */
    HpModifyAttr = 28,

    /**
     * 治疗修正.
     */
    CureModify = 30,

    /**
     * 触发技能效果.
     */
    Impact = 32,

    /**
     * 遗忘.
     */
    Forget = 33,

    /**
     * 最大生命转换属性.
     */
    MaxHpToAttribute = 34,

    /**
     * 低生命增伤.
     */
    LowHpDamageBoost = 42,

    /**
     * 免死保护.
     */
    DeathProtection = 44,

    /**
     * 护盾加成.
     */
    ShieldBoost = 46,

    /**
     * 暴击减伤.
     */
    CriticalDamageReduction = 48,

    /**
     * 技能抵消.
     */
    SkillBlock = 50,

    /**
     * 普攻吸血加成.
     */
    CommonLifeStealBoost = 56,

    /**
     * 普攻减伤.
     */
    CommonDamageReduction = 57,

    /**
     * 技能减伤.
     */
    SkillDamageReduction = 58,

    /**
     * 控制持续时间增加.
     */
    ControlDurationUp = 60,

    /**
     * 控制持续时间缩短.
     */
    ControlDurationDown = 61,

    /**
     * 过量治疗转护盾.
     */
    OverhealShield = 62,

    /**
     * 属性转换.
     */
    AttributeConvert = 63,

    /**
     * 层数.
     */
    Stack = 64,

    /**
     * 修改技能效果.
     */
    SkillImpactModifier = 65,

    /**
     * 叠层属性.
     */
    StackAttribute = 66,

    /**
     * 条件属性.
     */
    ConditionAttribute = 67
}

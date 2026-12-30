/**
 * 属性键. 个位为 0 表示最终属性, 1 为固定加成, 2 为百分比加成. 百分比属性没有 P 值.
 */
export enum AttrKey {
    /**
     * 血量.
     */
    Hp = 10,

    /**
     * 血量固定加成.
     */
    HpV = 11,

    /**
     * 血量百分比加成.
     */
    HpP = 12,

    /**
     * 怒气值.
     */
    Energy = 20,

    /**
     * 怒气值固定加成.
     */
    EnergyV = 21,

    /**
     * 怒气值百分比加成.
     */
    EnergyP = 22,

    /**
     * 最大血量.
     */
    HpLimit = 30,

    /**
     * 最大血量固定加成.
     */
    HpLimitV = 31,

    /**
     * 最大血量百分比加成.
     */
    HpLimitP = 32,

    /**
     * 攻击力.
     */
    Attack = 40,

    /**
     * 攻击力固定加成.
     */
    AttackV = 41,

    /**
     * 攻击力百分比加成.
     */
    AttackP = 42,

    /**
     * 法力值.
     */
    Magic = 50,

    /**
     * 法力值固定加成.
     */
    MagicV = 51,

    /**
     * 法力值百分比加成.
     */
    MagicP = 52,

    /**
     * 攻击速度.
     */
    AttackSpeed = 60,

    /**
     * 攻击速度固定加成.
     */
    AttackSpeedV = 61,

    /**
     * 攻击速度百分比加成.
     */
    AttackSpeedP = 62,

    /**
     * 移动速度.
     */
    MoveSpeed = 70,

    /**
     * 移动速度固定加成.
     */
    MoveSpeedV = 71,

    /**
     * 移动速度百分比加成.
     */
    MoveSpeedP = 72,

    /**
     * 护甲.
     */
    Armor = 80,

    /**
     * 护甲固定加成.
     */
    ArmorV = 81,

    /**
     * 护甲百分比加成.
     */
    ArmorP = 82,

    /**
     * 魔法抗性.
     */
    MagicResist = 90,

    /**
     * 魔法抗性固定加成.
     */
    MagicResistV = 91,

    /**
     * 魔法抗性百分比加成.
     */
    MagicResistP = 92,

    /**
     * 暴击伤害.
     */
    CriticalDamage = 100,

    /**
     * 暴击伤害固定加成.
     */
    CriticalDamageV = 101,

    /**
     * 暴击概率.
     */
    CriticalChance = 110,

    /**
     * 暴击概率固定加成.
     */
    CriticalChanceV = 111,

    /**
     * 攻击命中.
     */
    HitChance = 120,

    /**
     * 攻击命中固定加成.
     */
    HitChanceV = 121,

    /**
     * 闪避(最高80%).
     */
    Dodge = 130,

    /**
     * 闪避(最高80%)固定加成.
     */
    DodgeV = 131,

    /**
     * 效果命中.
     */
    EffectHit = 140,

    /**
     * 效果命中固定加成.
     */
    EffectHitV = 141,

    /**
     * 效果抵抗.
     */
    EffectResist = 150,

    /**
     * 效果抵抗固定加成.
     */
    EffectResistV = 151,

    /**
     * 生命恢复.
     */
    HpRegen = 160,

    /**
     * 生命恢复固定加成.
     */
    HpRegenV = 161,

    /**
     * 百分比生命恢复.
     */
    HpPercentRegen = 170,

    /**
     * 百分比生命恢复固定加成.
     */
    HpPercentRegenV = 171,

    /**
     * 穿甲.
     */
    ArmorPierce = 180,

    /**
     * 穿甲固定加成.
     */
    ArmorPierceV = 181,

    /**
     * 百分比穿甲.
     */
    ArmorPercentPierce = 190,

    /**
     * 百分比穿甲固定加成.
     */
    ArmorPercentPierceV = 191,

    /**
     * 法术穿透.
     */
    MagicResistPierce = 200,

    /**
     * 法术穿透固定加成.
     */
    MagicResistPierceV = 201,

    /**
     * 百分比法术穿透.
     */
    MagicResistPercentPierce = 210,

    /**
     * 百分比法术穿透固定加成.
     */
    MagicResistPercentPierceV = 211,

    /**
     * 物理吸血.
     */
    PhysicalLifeSteal = 220,

    /**
     * 物理吸血固定加成.
     */
    PhysicalLifeStealV = 221,

    /**
     * 法术吸血.
     */
    MagicLifeSteal = 230,

    /**
     * 法术吸血固定加成.
     */
    MagicLifeStealV = 231,

    /**
     * 全能吸血.
     */
    AllLifeSteal = 240,

    /**
     * 全能吸血固定加成.
     */
    AllLifeStealV = 241,

    /**
     * 造成治疗效果增加.
     */
    HealBonus = 250,

    /**
     * 造成治疗效果增加固定加成.
     */
    HealBonusV = 251,

    /**
     * 受到治疗效果增加.
     */
    HealTaken = 260,

    /**
     * 受到治疗效果增加固定加成.
     */
    HealTakenV = 261,

    /**
     * 怒气恢复.
     */
    EnergyRegen = 270,

    /**
     * 怒气恢复固定加成.
     */
    EnergyRegenV = 271,

    /**
     * 造成伤害增加.
     */
    DamageDealt = 280,

    /**
     * 造成伤害增加固定加成.
     */
    DamageDealtV = 281,

    /**
     * 受到伤害减免, 负数表示易伤.
     */
    DamageTaken = 290,

    /**
     * 受到伤害减免固定加成.
     */
    DamageTakenV = 291,

    /**
     * 攻击获得怒气.
     */
    AttackEnergy = 300,

    /**
     * 攻击获得怒气固定加成.
     */
    AttackEnergyV = 301,

    /**
     * 受击获得怒气.
     */
    HitEnergy = 310,

    /**
     * 受击获得怒气固定加成.
     */
    HitEnergyV = 311,

    /**
     * 闪避获得怒气.
     */
    DodgeEnergy = 320,

    /**
     * 闪避获得怒气固定加成.
     */
    DodgeEnergyV = 321,

    /**
     * 技能冷却缩减.
     */
    CooldownReduction = 330,

    /**
     * 技能冷却缩减固定加成.
     */
    CooldownReductionV = 331,

    /**
     * 攻击距离.
     */
    AttackRange = 340,

    /**
     * 攻击距离固定加成.
     */
    AttackRangeV = 341,

    /**
     * 攻击距离百分比加成.
     */
    AttackRangeP = 342
}

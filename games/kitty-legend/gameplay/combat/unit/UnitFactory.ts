import {UnitStage} from '../../defines/Enums.ts'
import type {MonsterTemplate, UnitTemplate} from '../../template/Templates.ts'
import type {BuffEffect_32_Impact} from './buff/effect/BuffEffect_32_Impact.ts'
import {Constants} from '../Constants.ts'
import {AttrKey} from './attr/AttrKey.ts'
import {UnitState} from './ai/UnitState.ts'
import {SkillType} from './skill/SkillType.ts'
import {CombatFactionIds, UnitAiType} from '../rule/CombatRuleTypes.ts'
import {applyEquipmentAttributes} from './CombatEquipmentCalculator.ts'
import type {CombatTables, Fighter} from '../scenario/CombatScenario.ts'
import {isObject, isInt32} from '../utils/ValidationUtils.ts'
import {AttrModule} from './attr/AttrModule.ts'
const f = Math.fround
function position(text: string) {
    const parts = text.split('|')
    if (parts.length !== 3 || !parts.every(x => x.trim() && Number.isFinite(f(Number(x)))))
        throw Error('位置必须为 X|Y|Z')
    const [X, Y, Z] = parts.map(x => f(Number(x)))
    return {X: X!, Y: Y!, Z: Z!}
}

/**
 * 根据单位数据创建战斗单位.
 */
export function createUnit(
    row: unknown,
    index: number,
    campIndex: number,
    spawn: string | undefined,
    tables: CombatTables,
    summon = false
) {
    if (
        !isObject(row) ||
        !isInt32(row.FactionId) ||
        row.FactionId < 0 ||
        !isInt32(row.Level) ||
        row.Level < 1 ||
        !isInt32(row.Quality) ||
        row.Quality < 0 ||
        typeof row.Position !== 'string'
    )
        throw Error('单位参数无效')
    if (
        (row.Stage !== UnitStage.Initial && row.Stage !== UnitStage.Evolved && row.Stage !== UnitStage.Awakened) ||
        !isInt32(row.Constellation) ||
        row.Constellation < 0 ||
        row.Constellation > 6 ||
        !Array.isArray(row.EquipPresetIds) ||
        !Array.isArray(row.AccessoryTemplateIds) ||
        row.AccessoryTemplateIds.length > 2
    ) {
        throw Error('进阶, 星座, 装备或饰品参数无效')
    }
    const aiType = row.AiProfile ?? UnitAiType.AutoCombat
    if (!isInt32(aiType) || !UnitAiType[aiType]) throw Error('单位 AI 职责无效')
    const template = tables.UnitTemplate.find(unit => unit.Id === row.TemplateId)
    if (!template) throw Error('暂未迁移该单位的战斗机制: ' + row.TemplateId)
    const quality = summon
        ? {AttrRate: 0, MaxLevel: 1}
        : tables.QualityRuleTemplate.find(q => q.Quality === template.Star + Number(row.Quality))
    if (!quality || row.Level > quality.MaxLevel) throw Error('星级或等级不符合品质规则')
    const skills = template.Skills.map(id => tables.SkillTemplate.find(skill => skill.Id === id))
    const stage = row.Stage
    const unlocked = skills.filter(skill => skill && skill.UnlockStage <= stage)
    const skill = unlocked.find(x => x?.Type === SkillType.Common)
    const ultimateSkill = unlocked.find(x => x?.Type === SkillType.Ultimate)
    const passiveSkill = unlocked.find(x => x?.Type === SkillType.Passive)
    if (
        stage === UnitStage.Awakened &&
        (!passiveSkill ||
            passiveSkill.CastTime ||
            passiveSkill.Cooldown ||
            passiveSkill.RecoveryTime ||
            passiveSkill.ProjectileId ||
            passiveSkill.TriggerEvery ||
            passiveSkill.TriggerImpacts.length ||
            !passiveSkill.Impacts.length)
    ) {
        throw Error('未支持的被动配置: ' + template.Id)
    }
    if (
        stage >= UnitStage.Evolved &&
        (!ultimateSkill ||
            ultimateSkill.ProjectileId ||
            ultimateSkill.TriggerEvery ||
            ultimateSkill.TriggerImpacts.length ||
            !ultimateSkill.Impacts.length ||
            ultimateSkill.CastTime <= 0)
    ) {
        throw Error('未支持的大招配置: ' + template.Id)
    }
    if (
        skills.includes(undefined) ||
        unlocked.length !== stage + 1 ||
        !skill ||
        skill.Type !== SkillType.Common ||
        skill.TriggerEvery > 0 !== skill.TriggerImpacts.length > 0 ||
        skill.CastTime <= 0 ||
        template.AttackSpeed <= 0 ||
        template.MoveSpeed <= 0 ||
        template.AttackRange <= 0
    )
        throw Error('未支持的技能或单位配置: ' + template.Id)
    const projectile = skill.ProjectileId ? tables.ProjectileTemplate.find(x => x.Id === skill.ProjectileId) : undefined
    if (
        skill.ProjectileId &&
        (!projectile ||
            ![1, 2].includes(projectile.Type) ||
            projectile.Count < 1 ||
            projectile.Speed <= 0 ||
            projectile.Radius <= 0 ||
            projectile.Range <= 0 ||
            projectile.LifeTime <= 0 ||
            skill.Impacts.length)
    ) {
        throw Error('暂未支持的弹道配置: ' + skill.ProjectileId)
    }
    const ids = projectile?.Impacts ?? skill.Impacts
    if (!ids.length) throw Error('缺少技能效果: ' + skill.Id)
    // 模板只在此处解析编号. 具体效果由本场的 ImpactRegistry 装配.
    function effect(id: number) {
        const template = tables.ImpactTemplate.find(row => row.Id === id)
        if (!template) throw Error('缺少技能效果: ' + id)
        return template
    }
    const impacts = ids.map(effect)
    const triggers = skill.TriggerImpacts.map(effect)
    const ultimate = ultimateSkill && {skill: ultimateSkill, impacts: ultimateSkill.Impacts.map(effect)}
    const passive = passiveSkill && {skill: passiveSkill, impacts: passiveSkill.Impacts.map(effect)}
    const listeners: BuffEffect_32_Impact[] = []
    const {base, rates, equipment, attributes} = calculateInitialAttributes(
        template,
        row.Level,
        quality.AttrRate,
        row.Constellation,
        row.EquipPresetIds,
        row.AccessoryTemplateIds,
        tables
    )
    const hp = attributes.get(AttrKey.HpLimit)!
    return {
        equipment,
        base,
        attributes,
        rates,
        triggers,
        passive,
        listeners,
        damaged: new Set<number>(),
        ultimate,
        castingUltimate: false,
        interrupted: false,
        castPosition: {X: 0, Y: 0, Z: 0},
        id: index + 2,
        aiType,
        faction: row.FactionId,
        campIndex,
        targetId: 0,
        template,
        skill,
        projectile,
        effect,
        impacts,
        recovery: 0,
        pos: position(row.Position || spawn || ''),
        hp,
        maxHp: hp,
        energy: 0,
        state: UnitState.Born,
        actionId: 0
    }
}

/**
 * 计算进入战斗前的属性, 供战斗单位和养成面板共用.
 */
export function calculateInitialAttributes(
    template: UnitTemplate,
    level: number,
    attrRate: number,
    constellation: number,
    equipPresetIds: unknown[],
    accessoryTemplateIds: unknown[],
    tables: CombatTables
) {
    // 品质加成作用于等级成长后的基础属性, 每步保持单精度.
    const base = new Map([
        [AttrKey.HpLimit, f(template.Hp + f(f(template.HpGrowth) * (level - 1)))],
        [AttrKey.Attack, f(template.Attack + f(f(template.AttackGrowth) * (level - 1)))],
        [AttrKey.Magic, f(template.Magic + f(f(template.MagicGrowth) * (level - 1)))],
        [AttrKey.AttackRange, f(template.AttackRange)],
        [AttrKey.AttackSpeed, f(template.AttackSpeed)],
        [AttrKey.MoveSpeed, f(template.MoveSpeed)],
        [AttrKey.Armor, f(template.Armor + f(f(template.ArmorGrowth) * (level - 1)))],
        [AttrKey.MagicResist, f(template.Resist + f(f(template.ResistGrowth) * (level - 1)))]
    ])
    for (const key of [
        AttrKey.CriticalDamage,
        AttrKey.CriticalChance,
        AttrKey.HitChance,
        AttrKey.Dodge,
        AttrKey.EffectHit,
        AttrKey.EffectResist,
        AttrKey.HpRegen,
        AttrKey.HealBonus,
        AttrKey.DodgeEnergy,
        AttrKey.HpPercentRegen,
        AttrKey.ArmorPierce,
        AttrKey.ArmorPercentPierce,
        AttrKey.MagicResistPierce,
        AttrKey.MagicResistPercentPierce,
        AttrKey.PhysicalLifeSteal,
        AttrKey.MagicLifeSteal,
        AttrKey.AllLifeSteal,
        AttrKey.HealTaken,
        AttrKey.EnergyRegen,
        AttrKey.DamageDealt,
        AttrKey.DamageTaken
    ])
        base.set(key, 0)
    base.set(AttrKey.AttackEnergy, Constants.BASE_ATTACK_ENERGY)
    base.set(AttrKey.HitEnergy, Constants.BASE_HIT_ENERGY)
    const rates = new Map([
        [AttrKey.HpLimitP, attrRate],
        [AttrKey.AttackP, attrRate],
        [AttrKey.MagicP, attrRate],
        [AttrKey.AttackSpeedP, 0],
        [AttrKey.MoveSpeedP, 0],
        [AttrKey.ArmorP, attrRate],
        [AttrKey.MagicResistP, attrRate]
    ])
    const equipment = applyEquipmentAttributes(
        template.Id,
        constellation,
        equipPresetIds,
        accessoryTemplateIds,
        tables,
        base,
        rates
    )
    const attributes = AttrModule.calc(base, rates)
    return {base, rates, equipment, attributes}
}

/**
 * 召唤物没有养成数据, 直接采用模板基础属性.
 */
export function createSummon(
    owner: Fighter,
    templateId: number,
    id: number,
    campIndex: number,
    tables: CombatTables
): Fighter {
    return createUnit(
        {
            TemplateId: templateId,
            FactionId: owner.faction,
            Stage: UnitStage.Initial,
            Constellation: 0,
            Level: 1,
            Quality: 0,
            Position: '0|0|0',
            EquipPresetIds: [],
            AccessoryTemplateIds: []
        },
        id - 2,
        campIndex,
        undefined,
        tables,
        true
    )
}

/**
 * 生存波次怪物沿用怪物模板的装备预设, 饰品和养成数据.
 */
export function createMonster(
    monster: MonsterTemplate,
    pos: Fighter['pos'],
    instanceId: number,
    campIndex: number,
    tables: CombatTables
) {
    return createUnit(
        {
            TemplateId: monster.UnitId,
            FactionId: CombatFactionIds.Enemy,
            Level: monster.Level,
            Stage: monster.Stage,
            Quality: monster.Quality,
            Constellation: 0,
            EquipPresetIds: monster.EquipPresetIds,
            AccessoryTemplateIds: monster.AccessoryIds,
            AiProfile: UnitAiType.SurvivalMonster,
            Position: [pos.X, pos.Y, pos.Z].join('|')
        },
        instanceId - 2,
        campIndex,
        undefined,
        tables
    )
}

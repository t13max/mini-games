import {UnitTemplate} from './UnitTemplate.ts'
import {SkillTemplate} from './SkillTemplate.ts'
import {ImpactTemplate} from './ImpactTemplate.ts'
import {ProjectileTemplate} from './ProjectileTemplate.ts'
import {BuffTemplate} from './BuffTemplate.ts'
import {BuffEffectTemplate} from './BuffEffectTemplate.ts'
import {MonsterTemplate} from './MonsterTemplate.ts'
import {EquipTemplate} from './EquipTemplate.ts'
import {ItemTemplate} from './ItemTemplate.ts'
import {ProductTemplate} from './ProductTemplate.ts'
import {PromotionTemplate} from './PromotionTemplate.ts'
import {ComposeTemplate} from './ComposeTemplate.ts'
import {DrawPoolTemplate} from './DrawPoolTemplate.ts'
import {DungeonTemplate} from './DungeonTemplate.ts'
import {FormationTemplate} from './FormationTemplate.ts'
import {TowerTemplate} from './TowerTemplate.ts'
import {TowerNodeTemplate} from './TowerNodeTemplate.ts'
import {EquipAffixTemplate} from './EquipAffixTemplate.ts'
import {EquipEnhanceTemplate} from './EquipEnhanceTemplate.ts'
import {SuitTemplate} from './SuitTemplate.ts'
import {AccessoryTemplate} from './AccessoryTemplate.ts'
import {QualityRuleTemplate} from './QualityRuleTemplate.ts'
import {ConstellationTemplate} from './ConstellationTemplate.ts'
import {SignInTemplate} from './SignInTemplate.ts'
import {StarterUnitTemplate} from './StarterUnitTemplate.ts'
import {EquipPresetTemplate} from './EquipPresetTemplate.ts'
import {RewardTemplate} from './RewardTemplate.ts'
import {UnitStageTemplate} from './UnitStageTemplate.ts'
import {DrawEntryTemplate} from './DrawEntryTemplate.ts'
import {GiftPackTemplate} from './GiftPackTemplate.ts'
import {RechargeTemplate} from './RechargeTemplate.ts'
import {SurvivalStageTemplate} from './SurvivalStageTemplate.ts'
import {SurvivalWaveTemplate} from './SurvivalWaveTemplate.ts'
import {EnemyGroupTemplate} from './EnemyGroupTemplate.ts'
import {ShopRuleTemplate} from './ShopRuleTemplate.ts'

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

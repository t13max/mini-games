import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ContentRegistry, ContentIndex} from '../../framework/registry/ContentRegistry.ts'
import type {TemplateBase} from '../../framework/template/TemplateBase.ts'
import {
    BuffEffectTemplate,
    templateName,
    templateTypes,
    tableSchema,
    type Tables,
    type TemplateType
} from './Templates.ts'
import {isTableValue, validateEffect, validateCrossTableRules} from './TableValidator.ts'
import type {ModInfo} from '../../framework/mod/ModInfo.ts'
import AccessoryTemplateRows from '../../mods/vanilla/tables/AccessoryTemplate.json'
import BuffEffectTemplateRows from '../../mods/vanilla/tables/BuffEffectTemplate.json'
import BuffTemplateRows from '../../mods/vanilla/tables/BuffTemplate.json'
import ComposeTemplateRows from '../../mods/vanilla/tables/ComposeTemplate.json'
import ConstellationTemplateRows from '../../mods/vanilla/tables/ConstellationTemplate.json'
import DrawEntryTemplateRows from '../../mods/vanilla/tables/DrawEntryTemplate.json'
import DrawPoolTemplateRows from '../../mods/vanilla/tables/DrawPoolTemplate.json'
import DungeonTemplateRows from '../../mods/vanilla/tables/DungeonTemplate.json'
import EnemyGroupTemplateRows from '../../mods/vanilla/tables/EnemyGroupTemplate.json'
import EquipAffixTemplateRows from '../../mods/vanilla/tables/EquipAffixTemplate.json'
import EquipEnhanceTemplateRows from '../../mods/vanilla/tables/EquipEnhanceTemplate.json'
import EquipPresetTemplateRows from '../../mods/vanilla/tables/EquipPresetTemplate.json'
import EquipTemplateRows from '../../mods/vanilla/tables/EquipTemplate.json'
import FormationTemplateRows from '../../mods/vanilla/tables/FormationTemplate.json'
import GiftPackTemplateRows from '../../mods/vanilla/tables/GiftPackTemplate.json'
import ImpactTemplateRows from '../../mods/vanilla/tables/ImpactTemplate.json'
import ItemTemplateRows from '../../mods/vanilla/tables/ItemTemplate.json'
import MonsterTemplateRows from '../../mods/vanilla/tables/MonsterTemplate.json'
import ProductTemplateRows from '../../mods/vanilla/tables/ProductTemplate.json'
import ProjectileTemplateRows from '../../mods/vanilla/tables/ProjectileTemplate.json'
import PromotionTemplateRows from '../../mods/vanilla/tables/PromotionTemplate.json'
import QualityRuleTemplateRows from '../../mods/vanilla/tables/QualityRuleTemplate.json'
import RechargeTemplateRows from '../../mods/vanilla/tables/RechargeTemplate.json'
import RewardTemplateRows from '../../mods/vanilla/tables/RewardTemplate.json'
import ShopRuleTemplateRows from '../../mods/vanilla/tables/ShopRuleTemplate.json'
import SignInTemplateRows from '../../mods/vanilla/tables/SignInTemplate.json'
import SkillTemplateRows from '../../mods/vanilla/tables/SkillTemplate.json'
import StarterUnitTemplateRows from '../../mods/vanilla/tables/StarterUnitTemplate.json'
import TrainingTemplateRows from '../../mods/vanilla/tables/TrainingTemplate.json'
import SuitTemplateRows from '../../mods/vanilla/tables/SuitTemplate.json'
import SurvivalStageTemplateRows from '../../mods/vanilla/tables/SurvivalStageTemplate.json'
import SurvivalWaveTemplateRows from '../../mods/vanilla/tables/SurvivalWaveTemplate.json'
import TowerNodeTemplateRows from '../../mods/vanilla/tables/TowerNodeTemplate.json'
import TowerTemplateRows from '../../mods/vanilla/tables/TowerTemplate.json'
import UnitStageTemplateRows from '../../mods/vanilla/tables/UnitStageTemplate.json'
import UnitTemplateRows from '../../mods/vanilla/tables/UnitTemplate.json'

const VANILLA_ROWS = {
    AccessoryTemplate: AccessoryTemplateRows,
    BuffEffectTemplate: BuffEffectTemplateRows,
    BuffTemplate: BuffTemplateRows,
    ComposeTemplate: ComposeTemplateRows,
    ConstellationTemplate: ConstellationTemplateRows,
    DrawEntryTemplate: DrawEntryTemplateRows,
    DrawPoolTemplate: DrawPoolTemplateRows,
    DungeonTemplate: DungeonTemplateRows,
    EnemyGroupTemplate: EnemyGroupTemplateRows,
    EquipAffixTemplate: EquipAffixTemplateRows,
    EquipEnhanceTemplate: EquipEnhanceTemplateRows,
    EquipPresetTemplate: EquipPresetTemplateRows,
    EquipTemplate: EquipTemplateRows,
    FormationTemplate: FormationTemplateRows,
    GiftPackTemplate: GiftPackTemplateRows,
    ImpactTemplate: ImpactTemplateRows,
    ItemTemplate: ItemTemplateRows,
    MonsterTemplate: MonsterTemplateRows,
    ProductTemplate: ProductTemplateRows,
    ProjectileTemplate: ProjectileTemplateRows,
    PromotionTemplate: PromotionTemplateRows,
    QualityRuleTemplate: QualityRuleTemplateRows,
    RechargeTemplate: RechargeTemplateRows,
    RewardTemplate: RewardTemplateRows,
    ShopRuleTemplate: ShopRuleTemplateRows,
    SignInTemplate: SignInTemplateRows,
    SkillTemplate: SkillTemplateRows,
    StarterUnitTemplate: StarterUnitTemplateRows,
    TrainingTemplate: TrainingTemplateRows,
    SuitTemplate: SuitTemplateRows,
    SurvivalStageTemplate: SurvivalStageTemplateRows,
    SurvivalWaveTemplate: SurvivalWaveTemplateRows,
    TowerNodeTemplate: TowerNodeTemplateRows,
    TowerTemplate: TowerTemplateRows,
    UnitStageTemplate: UnitStageTemplateRows,
    UnitTemplate: UnitTemplateRows
} satisfies Record<keyof Tables, unknown>

let vanilla: Tables | undefined

/**
 * 初始化游戏或独立运行战斗工具时首次读取原版表, 全部校验通过后才缓存.
 */
export function getVanillaTables(): Tables {
    if (!vanilla) {
        const tables = Object.fromEntries(
            Object.entries(VANILLA_ROWS).map(([name, rows]) => [
                name,
                loadTemplate(templateTypes[name as keyof Tables], rows)
            ])
        ) as Tables
        validateCrossTableRules(tables)
        vanilla = tables
    }
    return vanilla
}

/**
 * 原版与扩展共用行校验和实例化. 只有扩展允许留空编号交给注册表分配.
 */
export function loadTemplate<T extends TemplateType>(type: T, input: unknown, isMod = false): InstanceType<T>[] {
    const name = templateName(type)
    const ids = new Set<number>()
    if (!Array.isArray(input)) throw Error(name + ' 必须是数组')
    const schema = tableSchema[name]
    const columns = Object.entries(schema)
    return input.map((entry, index) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw Error(name + ' 行格式无效')
        const row: Record<string, unknown> = {Id: 0, Key: '', ...entry}
        for (const [field, columnType] of columns) {
            if (!isTableValue(row[field], columnType))
                throw Error(name + '[' + index + '].' + field + ' 缺失或类型错误')
        }
        for (const key of Object.keys(row)) if (!Object.hasOwn(schema, key)) throw Error(name + ' 未知字段 ' + key)
        const template = Object.assign(new type(), row)
        if (template.Id < 0 || (!template.Id && !template.Key.trim())) throw Error(name + ' 需要正整数 Id 或稳定 Key')
        if (!isMod && !template.Id) throw Error(name + ' 缺少原版 Id')
        if (template.Id && ids.has(template.Id)) throw Error(name + ' 重复 Id ' + template.Id)
        ids.add(template.Id)
        if (template instanceof BuffEffectTemplate) validateEffect(template)
        return template as InstanceType<T>
    })
}

/**
 * 加载原版与已按依赖排序的扩展. 所有显式编号都要在分配自动编号前预留.
 */
export function loadTablesFrom(packs: readonly ModInfo[], previous: unknown) {
    const base = getVanillaTables()
    const registry = new ContentIndex(base, previous)
    const sources = packs.map(pack => ({
        manifest: pack.manifest,
        tables: Array.from(pack.tables, ([name, input]) => {
            if (!Object.hasOwn(templateTypes, name)) throw Error('未知配置表 ' + name)
            const rows = loadTemplate(templateTypes[name as keyof Tables], input, true)
            for (const row of rows) registry.reserve(row.Id)
            return {name, rows}
        })
    }))
    const tables = new Map<string, Map<number, TemplateBase>>()
    function apply(name: string, rows: TemplateBase[], namespace: string) {
        const target = tables.get(name) ?? new Map<number, TemplateBase>()
        tables.set(name, target)
        const seen = new Set<number>()
        for (const source of rows) {
            const key = source.Key
                ? (source.Key.includes(':') ? source.Key : namespace + ':' + source.Key).toLowerCase()
                : ''
            const full = name.toLowerCase() + ':' + key
            const id = source.Id || registry.getOrCreate(full)
            if (source.Id) registry.registerBuiltin(key ? full : '', id)
            if (seen.has(id)) throw Error(name + ' 重复 Id ' + id)
            seen.add(id)
            source.Id = id
            source.Key = key
            target.set(id, source)
        }
    }
    for (const name of Object.keys(tableSchema) as (keyof Tables)[])
        apply(
            name,
            base[name].map(row => Object.assign(new templateTypes[name](), row)),
            'game'
        )
    for (const source of sources) {
        for (const {name, rows} of source.tables) apply(name, rows, source.manifest.namespace)
    }
    const result = Object.fromEntries(Array.from(tables, ([name, rows]) => [name, [...rows.values()]])) as Tables
    validateCrossTableRules(result)
    return {tables: result, index: registry}
}

/**
 * 当前生效的配置表和 Mod 内容键.
 */
export class TemplateManager extends ServiceBase {
    private active?: Tables

    /**
     * 加载原版表并登记内置键.
     */
    override initialize() {
        if (this.active) return
        const tables = getVanillaTables()
        const index = ContentRegistry.inst().index
        for (const [name, rows] of Object.entries(tables)) {
            for (const row of rows) {
                const key = row.Key && (row.Key.includes(':') ? row.Key : 'game:' + row.Key)
                index.registerBuiltin(key ? name + ':' + key : '', row.Id)
            }
        }
        this.active = tables
    }

    /**
     * 当前生效的玩法配置.
     */
    get tables() {
        return this.active ?? getVanillaTables()
    }

    /**
     * 启用已完整校验的表.
     */
    setTables(tables: Tables) {
        this.active = tables
    }

    /**
     * 按主键查询, 保留具体表的字段类型.
     */
    get<T extends TemplateType>(type: T, id: number): InstanceType<T> | undefined {
        return this.getAll(type).find(row => row.Id === id)
    }

    /**
     * 按原版加载顺序返回表内全部配置.
     */
    getAll<T extends TemplateType>(type: T): ReadonlyArray<InstanceType<T>> {
        const name = templateName(type)
        const rows = this.tables[name]
        return rows as unknown as ReadonlyArray<InstanceType<T>>
    }

    /**
     * 判断给定模板主键是否存在.
     */
    has<T extends TemplateType>(type: T, id: number) {
        return this.get(type, id) !== undefined
    }

    /**
     * 通过完整的命名空间和 Key 查询配置.
     */
    getByKey<T extends TemplateType>(type: T, key: string) {
        const id = ContentRegistry.inst().find(templateName(type) + ':' + key)
        return id === undefined ? undefined : this.get(type, id)
    }

    /**
     * 清理索引并恢复原版配置.
     */
    override shutdown() {
        this.active = undefined
    }
}

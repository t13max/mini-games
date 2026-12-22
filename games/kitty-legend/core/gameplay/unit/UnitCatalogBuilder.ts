import {templateName, type TemplateType} from '../../template/TemplateRegistry.ts'
import {StarterUnitTemplate} from '../../template/StarterUnitTemplate.ts'
import {UnitTemplate} from '../../template/UnitTemplate.ts'
import {SkillTemplate} from '../../template/SkillTemplate.ts'
import {catalogTables} from '../../template/CatalogTables.ts'

function indexById<T extends TemplateType>(rows: readonly InstanceType<T>[], type: T) {
    const index = new Map<number, InstanceType<T>>()
    for (const row of rows) {
        if (!Number.isSafeInteger(row.Id) || index.has(row.Id))
            throw Error(`${templateName(type)} 的 Id 无效或重复: ${row.Id}`)
        index.set(row.Id, row)
    }
    return index
}

/**
 * 解析单位图鉴和开局候选, 校验引用后才向调用方发布.
 */
export function createCatalog(
    unitRows = catalogTables.UnitTemplate,
    skillRows = catalogTables.SkillTemplate,
    starterRows = catalogTables.StarterUnitTemplate
) {
    const skillIndex = indexById(skillRows, SkillTemplate)
    const unitIndex = indexById(unitRows, UnitTemplate)
    indexById(starterRows, StarterUnitTemplate)
    const entries = Array.from(unitIndex.values(), unit => {
        const abilities = unit.Skills.map(id => {
            const skill = skillIndex.get(id)
            if (!skill) throw Error(`单位 ${unit.Id} 引用了不存在的技能 ${id}`)
            return Object.freeze({id, name: skill.Name, desc: skill.Desc})
        })
        return Object.freeze({
            id: unit.Id,
            name: unit.Name,
            star: unit.Star,
            role: unit.Role,
            hp: unit.Hp,
            attack: unit.Attack,
            magic: unit.Magic,
            skills: Object.freeze(abilities)
        })
    })
    const byId = new Map(entries.map(unit => [unit.id, unit]))
    const candidates = Array.from(new Set(starterRows.map(row => row.UnitId)), id => {
        const unit = byId.get(id)
        if (!unit) throw Error(`开局配置引用了不存在的单位 ${id}`)
        return unit
    })
    return Object.freeze({units: Object.freeze(entries), starters: Object.freeze(candidates)})
}

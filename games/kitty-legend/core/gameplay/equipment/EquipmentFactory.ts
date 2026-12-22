import type {EquipPresetTemplate} from '../../template/EquipPresetTemplate.ts'
import type {EquipTemplate} from '../../template/EquipTemplate.ts'
import type {EquipAffixTemplate} from '../../template/EquipAffixTemplate.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {EquipData} from '../../data/Datas.ts'
import type {RandomUtils} from '../../random/RandomUtils.ts'
import {parseAttrs} from './EquipmentAttributeCalculator.ts'

const f = Math.fround

function rollValue(affix: EquipAffixTemplate, random: RandomUtils) {
    const min = f(affix.MinValue),
        max = f(affix.MaxValue)
    if (max <= min) return min
    // Math.Round(value, 2) 遇到中点向偶数舍入.
    const scaled = (min + random.nextDouble() * f(max - min)) * 100
    const floor = Math.floor(scaled)
    return f((scaled - floor === 0.5 && floor % 2 === 0 ? floor : Math.round(scaled)) / 100)
}

/**
 * 按槽位从词条池生成一件装备.
 */
export function rollAttrs(template: EquipTemplate, id: number, random: RandomUtils, tables: GameTables): EquipData {
    function pool(field: 'MainSlots' | 'SubSlots') {
        const rows = tables.EquipAffixTemplate.filter(row => row[field].includes(template.Slot))
        return rows.filter((row, index) => rows.findIndex(other => other.AttrKey === row.AttrKey) === index)
    }
    const mains = pool('MainSlots')
    if (!mains.length) throw Error('装备主属性池为空')
    const main = mains[random.next(mains.length)]!
    const subs = pool('SubSlots').filter(row => row.AttrKey !== main.AttrKey)
    if (subs.length < 2) throw Error('装备次属性池不足')
    const first = subs.splice(random.next(subs.length), 1)[0]!
    const second = subs[random.next(subs.length)]!
    return {
        Id: id,
        TemplateId: template.Id,
        Level: 0,
        MainAttrKey: main.AttrKey,
        EnhancedSubAttrKeys: [],
        Attrs: Object.fromEntries([main, first, second].map(row => [row.AttrKey, rollValue(row, random)]))
    }
}

/**
 * 按预设还原主属性和强化词条.
 */
export function buildPresetData(preset: EquipPresetTemplate, id: number): EquipData {
    const attrs = parseAttrs(preset.SubAttrs)
    attrs.set(preset.MainAttrKey, f(preset.MainAttrValue))
    return {
        Id: id,
        TemplateId: preset.EquipId,
        Level: preset.Level,
        MainAttrKey: preset.MainAttrKey,
        Attrs: Object.fromEntries(attrs),
        EnhancedSubAttrKeys: [...preset.EnhancedSubAttrKeys]
    }
}

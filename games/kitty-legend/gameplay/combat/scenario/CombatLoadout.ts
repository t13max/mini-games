import {CombatFactionIds} from '../rule/CombatRuleTypes.ts'
import type {SaveData, UnitData} from '../../data/Datas.ts'

/**
 * 将角色穿戴的实际词条转换为本场独占的负编号预设, 保留强化前的基础值.
 */
export function buildLoadout(save: SaveData, unit: UnitData) {
    const presets = Object.values(unit.EquipIdMap).map(id => {
        const equip = save.EquipMap[id]!
        const SubAttrs = Object.entries(equip.Attrs)
            .filter(([key]) => Number(key) !== equip.MainAttrKey)
            .map(([key, value]) => key + '*' + value)
            .join(',')
        return {
            Id: -id,
            Key: '',
            Desc: '',
            EquipId: equip.TemplateId,
            Level: equip.Level,
            MainAttrKey: equip.MainAttrKey,
            MainAttrValue: equip.Attrs[equip.MainAttrKey]!,
            SubAttrs,
            EnhancedSubAttrKeys: [...equip.EnhancedSubAttrKeys]
        }
    })
    return {
        presets,
        hero: {
            FactionId: CombatFactionIds.Player,
            Position: '',
            TemplateId: unit.TemplateId,
            Stage: unit.Stage,
            Quality: unit.Quality,
            Level: unit.Level,
            Constellation: unit.Constellation,
            EquipPresetIds: presets.map(row => row.Id),
            AccessoryTemplateIds: unit.AccessoryIds.map(id => save.AccessoryMap[id]!.TemplateId)
        }
    }
}

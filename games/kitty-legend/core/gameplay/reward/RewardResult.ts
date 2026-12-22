import type {GameTables} from '../../template/GameTables.ts'
import type {RewardResp} from '../../contracts/RewardContracts.ts'
import type {RewardInfo} from '../../contracts/RewardContracts.ts'
import type {SaveData} from '../../data/Datas.ts'
import {RewardType} from '../../defines/GameplayEnums.ts'
import {buildPresetData} from '../equipment/EquipmentFactory.ts'

/**
 * 实发资产按本次事务分配的实例编号提取. 副本多次掉落合并相同物品, 普通奖励保留条目顺序.
 */
export function getIssuedReward(
    data: SaveData,
    start: number,
    entries: RewardInfo['entries'],
    merge = false
): RewardResp {
    const Items: RewardResp['Items'] = []
    for (const {type, id, count} of entries) {
        if (type !== RewardType.Item) continue
        const prior = merge && Items.find(item => item.ItemId === id)
        if (prior) prior.Count += count
        else Items.push({ItemId: id, Count: count})
    }
    return structuredClone({
        Items,
        Units: Object.values(data.UnitMap).filter(row => row.Id >= start),
        Equips: Object.values(data.EquipMap).filter(row => row.Id >= start),
        Accessories: Object.values(data.AccessoryMap).filter(row => row.Id >= start)
    })
}

/**
 * 预览只展示模板, 不分配实例编号或随机装备词条.
 */
export function previewReward(entries: RewardInfo['entries'], tables: GameTables): RewardResp {
    const result: RewardResp = {Items: [], Units: [], Equips: [], Accessories: []}
    for (const {type, id: TemplateId, count} of entries) {
        if (type === RewardType.Item) {
            result.Items.push({ItemId: TemplateId, Count: count})
            continue
        }
        for (let i = 0; i < count; i++) {
            switch (type) {
                case RewardType.Unit:
                    result.Units.push({
                        Id: 0,
                        TemplateId,
                        Level: 1,
                        Stage: 0,
                        Quality: 0,
                        Constellation: 0,
                        DuplicateCount: 0,
                        EquipIdMap: {},
                        AccessoryIds: []
                    })
                    break
                case RewardType.Equip:
                    result.Equips.push({
                        Id: 0,
                        TemplateId,
                        Level: 0,
                        MainAttrKey: 0,
                        Attrs: {},
                        EnhancedSubAttrKeys: []
                    })
                    break
                case RewardType.EquipPreset:
                    result.Equips.push(
                        buildPresetData(tables.EquipPresetTemplate.find(row => row.Id === TemplateId)!, 0)
                    )
                    break
                case RewardType.Accessory:
                    result.Accessories.push({Id: 0, TemplateId})
                    break
            }
        }
    }
    return result
}

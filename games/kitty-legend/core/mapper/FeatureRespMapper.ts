import type {SaveData, ShopData, DungeonBattleData} from '../data/Datas.ts'
import type {GameTables} from '../config/GameTables.ts'
import {actualCost} from '../gameplay/shop/ShopManager.ts'
import {buildPresetData} from '../gameplay/equipment/EquipmentFactory.ts'
import {RewardType} from '../defines/GameplayEnums.ts'
import type {RewardInfo, RewardResp} from '../contracts/RewardContracts.ts'
import type {DungeonChallengeResp} from '../contracts/DungeonContracts.ts'
import type {SaveResp} from '../contracts/SaveContracts.ts'
import type {ShopResp} from '../contracts/ShopContracts.ts'
import {AssetRespMapper} from './AssetRespMapper.ts'

/**
 * 对齐原版玩法协议. 只使用本次操作的快照, 不再调用会推进随机序列的玩法方法.
 */
export class FeatureRespMapper {
    /**
     * 根据货架和商品配置补齐名称, 折扣和限购信息.
     */
    static shop(data: ShopData, tables: GameTables): ShopResp {
        const rule = tables.ShopRuleTemplate[0]!
        const {RefreshCount, DailyRefreshCount} = data
        const Products = Object.values(data.ProductMap)
            .sort((a, b) => a.Index - b.Index)
            .map(product => {
                const {Name, Desc, RewardId, CostItemId, CostCount, DailyBuyLimit} = tables.ProductTemplate.find(
                    row => row.Id === product.TemplateId
                )!
                return {
                    ...product,
                    Name,
                    Desc,
                    RewardId,
                    CostItemId,
                    CostCount: actualCost(CostCount, product.PriceRate),
                    DailyBoughtCount: data.DailyBuyCountMap[product.TemplateId] ?? 0,
                    DailyBuyLimit
                }
            })
        return {
            RefreshCount,
            DailyRefreshCount,
            DailyRefreshLimit: rule.DailyRefreshLimit,
            NextRefreshCost: rule.RefreshCosts[DailyRefreshCount] ?? 0,
            Products
        }
    }

    /**
     * 构造存档对外响应, 排除内部随机序列和实例分配器.
     */
    static save(data: SaveData, tables: GameTables): SaveResp {
        const {Name, Seed, Unlimited, Tower, Daily, PlayerProgress} = data
        const {StarterSelected, StarterUnitId, GiftPackOrders, RechargeOrders} = PlayerProgress
        return {
            Name,
            Seed,
            Unlimited,
            Units: Object.values(data.UnitMap),
            Equips: Object.values(data.EquipMap),
            Accessories: Object.values(data.AccessoryMap),
            Inventory: AssetRespMapper.inventory(data),
            Shop: this.shop(data.Shop, tables),
            Formations: Object.values(data.FormationMap).map(row => AssetRespMapper.formation(row)),
            Dungeons: Object.values(data.DungeonMap),
            DrawPools: Object.entries(data.Draw.PoolMap).map(([id, progress]) => ({PoolId: Number(id), ...progress})),
            Tower,
            Daily,
            PlayerProgress: {StarterSelected, StarterUnitId},
            GiftPacks: {Orders: GiftPackOrders},
            Recharges: {Orders: RechargeOrders}
        }
    }

    /**
     * 将已固定的敌阵转换为挑战预览.
     */
    static challenge({DungeonId, Encounters}: DungeonBattleData): DungeonChallengeResp {
        return {DungeonId, BattleCount: Encounters.length, Encounters: structuredClone(Encounters)}
    }

    /**
     * 实发资产按本次事务分配的实例编号提取. 副本多次掉落合并相同物品, 普通奖励保留条目顺序.
     */
    static reward(data: SaveData, start: number, entries: RewardInfo['entries'], merge = false): RewardResp {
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
    static preview(entries: RewardInfo['entries'], tables: GameTables): RewardResp {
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
}

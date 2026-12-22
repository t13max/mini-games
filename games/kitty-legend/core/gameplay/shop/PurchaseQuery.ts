import {gameplay} from '../../service/GameplayService.ts'
import {GiftPackManager} from './GiftPackManager.ts'
import {RechargeManager} from './RechargeManager.ts'
import {vanillaTables, type GameTables} from '../../template/GameTables.ts'
import type {SaveData} from '../../data/Datas.ts'
import {describeReward} from '../reward/RewardManager.ts'

/**
 * 商品展示不推进随机数. 使用当前生效的配置, 支持 Mod 替换价格和奖励.
 */
export function getPurchaseCatalog(tables: GameTables = vanillaTables) {
    return {
        gifts: tables.GiftPackTemplate.map(row => ({
            id: row.Id,
            name: row.Name,
            cost: row.CostCount,
            itemId: row.CostItemId,
            currency: tables.ItemTemplate.find(item => item.Id === row.CostItemId)?.Name ?? '#' + row.CostItemId,
            rewardId: row.RewardId,
            reward: describeReward(tables, row.RewardId)
        })),
        recharges: tables.RechargeTemplate.map(row => ({
            id: row.Id,
            name: row.Name,
            price: row.Price,
            rewardId: row.RewardId,
            reward: describeReward(tables, row.RewardId)
        }))
    }
}

/**
 * 获取礼包购买记录和充值购买记录, 新订单排在前面.
 */
export function getOrders(save: SaveData, tables: GameTables) {
    return [
        ...gameplay(save, tables, GiftPackManager).getProgress(),
        ...gameplay(save, tables, RechargeManager).getProgress()
    ].sort((a, b) => b.orderId - a.orderId)
}

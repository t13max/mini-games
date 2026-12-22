import {FeatureRespMapper} from '../../mapper/FeatureRespMapper.ts'
import type {PurchaseGiftPackResp} from '../../contracts/PurchaseContracts.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {GameplayService} from '../../service/GameplayService.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {fail} from '../../service/Result.ts'
import type {PurchaseGiftPackReq} from '../../contracts/PurchaseContracts.ts'

/**
 * 礼包购买管理器.
 */
export class GiftPackManager extends GameplayService {
    /**
     * 获取礼包购买记录.
     */
    getProgress() {
        return this.save.PlayerProgress.GiftPackOrders.map(row => ({
            orderId: row.OrderId,
            id: row.GiftPackId,
            createAt: row.CreateAt,
            type: 'gift' as const
        }))
    }

    /**
     * 购买礼包并发放配置奖励. 预览通过后才消耗礼包货币.
     */
    purchase({giftPackId}: PurchaseGiftPackReq, now: number) {
        const progress = this.save.PlayerProgress
        if (progress.NextOrderId >= 0x7fffffff) return fail(ErrorCode.InvalidState, '订单编号超出范围')
        const template = this.tables.GiftPackTemplate.find(row => row.Id === giftPackId)
        if (!template) return fail(ErrorCode.TemplateNotFound, '礼包配置不存在')
        const currency = this.tables.ItemTemplate.find(row => row.Id === template.CostItemId)
        if (!currency || template.CostItemId <= 0 || template.CostCount <= 0)
            return fail(ErrorCode.InvalidState, '礼包价格配置无效')
        const preview = this.getService(RewardManager).preview({rewardId: template.RewardId})
        if (!preview.success) return preview
        const cost = this.getService(InventoryManager).consume({itemId: currency.Id, count: template.CostCount})
        if (!cost.success) return fail(ErrorCode.ResourceNotEnough, currency.Name + '不足')
        const first = this.save.NextInstanceId
        const reward = this.getService(RewardManager).receive({rewardId: template.RewardId})
        if (!reward.success) return reward
        const orderId = progress.NextOrderId++
        progress.GiftPackOrders.push({OrderId: orderId, CreateAt: now, GiftPackId: giftPackId})
        const response: PurchaseGiftPackResp = {
            OrderId: orderId,
            GiftPackId: giftPackId,
            CostItemId: template.CostItemId,
            CostCount: template.CostCount,
            Reward: FeatureRespMapper.reward(this.save, first, reward.entries)
        }
        return {...reward, response, data: template.Name + '成功，订单 #' + orderId + '，获得 ' + reward.data}
    }
}

import {FeatureRespMapper} from '../../mapper/FeatureRespMapper.ts'
import type {RechargeResp} from '../../contracts/PurchaseContracts.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {GameplayService} from '../../service/GameplayService.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import {fail} from '../../service/Result.ts'
import type {RechargeReq} from '../../contracts/PurchaseContracts.ts'

/**
 * 充值商品管理器.
 */
export class RechargeManager extends GameplayService {
    /**
     * 获取充值购买记录.
     */
    getProgress() {
        return this.save.PlayerProgress.RechargeOrders.map(row => ({
            orderId: row.OrderId,
            id: row.RechargeId,
            createAt: row.CreateAt,
            type: 'recharge' as const
        }))
    }

    /**
     * 模拟支付并发放充值商品奖励, 不调用支付接口.
     */
    purchase({rechargeId}: RechargeReq, now: number) {
        const progress = this.save.PlayerProgress
        if (progress.NextOrderId >= 0x7fffffff) return fail(ErrorCode.InvalidState, '订单编号超出范围')
        const template = this.tables.RechargeTemplate.find(row => row.Id === rechargeId)
        if (!template) return fail(ErrorCode.TemplateNotFound, '充值商品配置不存在')
        if (template.Price <= 0) return fail(ErrorCode.InvalidState, '充值商品价格配置无效')
        const preview = this.getService(RewardManager).preview({rewardId: template.RewardId})
        if (!preview.success) return preview
        const first = this.save.NextInstanceId
        const reward = this.getService(RewardManager).receive({rewardId: template.RewardId})
        if (!reward.success) return reward
        const orderId = progress.NextOrderId++
        progress.RechargeOrders.push({OrderId: orderId, CreateAt: now, RechargeId: rechargeId})
        const response: RechargeResp = {
            OrderId: orderId,
            RechargeId: rechargeId,
            Price: template.Price,
            Reward: FeatureRespMapper.reward(this.save, first, reward.entries)
        }
        return {...reward, response, data: '模拟充值成功，订单 #' + orderId + '，获得 ' + reward.data}
    }
}

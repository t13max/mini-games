import {RechargeTemplate} from '../../template/Templates.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import {TemplateManager} from '../../template/TemplateManager.ts'
import {DataManager} from '../../data/DataManager.ts'
import {ServiceBase} from '../../service/ServiceBase.ts'
import {getIssuedReward} from '../reward/RewardResult.ts'
import type {RechargeResp} from '../../contracts/PurchaseContracts.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {fail} from '../../defines/Result.ts'
import type {RechargeReq} from '../../contracts/PurchaseContracts.ts'

/**
 * 充值商品管理器.
 */
export class RechargeManager extends ServiceBase {

    /**
     * 获取充值购买记录.
     */
    getProgress() {
        return DataManager.inst().save.PlayerProgress.RechargeOrders.map(row => ({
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
        const progress = DataManager.inst().save.PlayerProgress
        if (progress.NextOrderId >= 0x7fffffff) return fail(ErrorCode.InvalidState, '订单编号超出范围')
        const template = TemplateManager.inst().get(RechargeTemplate, rechargeId)
        if (!template) return fail(ErrorCode.TemplateNotFound, '充值商品配置不存在')
        if (template.Price <= 0) return fail(ErrorCode.InvalidState, '充值商品价格配置无效')
        const preview = RewardManager.inst().preview({rewardId: template.RewardId})
        if (!preview.success) return preview
        const first = DataManager.inst().save.NextInstanceId
        const reward = RewardManager.inst().receive({rewardId: template.RewardId})
        if (!reward.success) return reward
        const orderId = progress.NextOrderId++
        progress.RechargeOrders.push({OrderId: orderId, CreateAt: now, RechargeId: rechargeId})
        const response: RechargeResp = {
            OrderId: orderId,
            RechargeId: rechargeId,
            Price: template.Price,
            Reward: getIssuedReward(DataManager.inst().save, first, reward.entries)
        }
        return {...reward, response, data: '模拟充值成功，订单 #' + orderId + '，获得 ' + reward.data}
    }
}

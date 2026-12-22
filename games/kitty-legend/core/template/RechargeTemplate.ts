import {TemplateBase} from './TemplateBase.ts'

/**
 * 充值商品模板.
 */
export class RechargeTemplate extends TemplateBase {
    /**
     * 充值商品名称.
     */
    Name = ''

    /**
     * 充值商品描述.
     */
    Desc = ''

    /**
     * 模拟支付价格, 单位为元.
     */
    Price = 0

    /**
     * 充值到账奖励 ID.
     */
    RewardId = 0
}

import {TemplateBase} from './TemplateBase.ts'

/**
 * 商品模板
 */
export class ProductTemplate extends TemplateBase {
    /**
     * 购买奖励 ID.
     */
    RewardId = 0

    /**
     * 商店槽位.
     */
    Slot = 0

    /**
     * 刷新权重.
     */
    Weight = 0

    /**
     * 购买消耗道具 ID.
     */
    CostItemId = 0

    /**
     * 购买消耗数量.
     */
    CostCount = 0

    /**
     * 每次刷新后的可购买次数.
     */
    BuyCount = 1

    /**
     * 每日购买上限.
     */
    DailyBuyLimit = 1

    /**
     * 可随机到的价格比例, 万分比.
     */
    PriceRates: number[] = []

    /**
     * 价格比例对应的随机权重.
     */
    PriceRateWeights: number[] = []

    /**
     * 名称.
     */
    Name = ''

    /**
     * 描述.
     */
    Desc = ''
}

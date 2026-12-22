import {TemplateBase} from './TemplateBase.ts'

/**
 * 礼包模板.
 */
export class GiftPackTemplate extends TemplateBase {
    /**
     * 礼包名称.
     */
    Name = ''

    /**
     * 礼包描述.
     */
    Desc = ''

    /**
     * 购买礼包消耗的道具 ID.
     */
    CostItemId = 0

    /**
     * 购买礼包消耗的道具数量.
     */
    CostCount = 0

    /**
     * 礼包奖励 ID.
     */
    RewardId = 0
}

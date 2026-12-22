import {TemplateBase} from './TemplateBase.ts'

/**
 * 商店全局规则模板.
 */
export class ShopRuleTemplate extends TemplateBase {
    /**
     * 主动刷新消耗的道具 ID.
     */
    RefreshCostItemId = 0

    /**
     * 每日主动刷新次数上限.
     */
    DailyRefreshLimit = 0

    /**
     * 每次主动刷新消耗的金币数量.
     */
    RefreshCosts: number[] = []
}

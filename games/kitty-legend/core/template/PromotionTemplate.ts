import {TemplateBase} from './TemplateBase.ts'

/**
 * 单位升级消耗模板.
 */
export class PromotionTemplate extends TemplateBase {
    /**
     * 目标等级.
     */
    Level = 0

    /**
     * 升级消耗道具 ID.
     */
    CostItemId = 0

    /**
     * 从上一等级升至目标等级的消耗数量.
     */
    CostCount = 0
}

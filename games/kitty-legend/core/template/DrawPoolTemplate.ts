import {TemplateBase} from './TemplateBase.ts'

/**
 * 抽卡池模板.
 */
export class DrawPoolTemplate extends TemplateBase {
    /**
     * 卡池名称.
     */
    Name = ''

    /**
     * 卡池描述.
     */
    Desc = ''

    /**
     * 单次抽取消耗道具 ID.
     */
    CostItemId = 0

    /**
     * 单次抽取消耗数量.
     */
    CostCount = 0

    /**
     * 默认抽卡道具不足时使用的替代道具 ID.
     */
    AlternativeCostItemId = 0

    /**
     * 单次抽取的替代道具消耗数量.
     */
    AlternativeCostCount = 0

    /**
     * 四星保底抽数.
     */
    FourStarGuarantee = 0

    /**
     * 五星保底抽数.
     */
    FiveStarGuarantee = 0

    /**
     * 卡池前多少抽优先获得未拥有角色, 0 表示不启用.
     */
    UniqueDrawCount = 0
}

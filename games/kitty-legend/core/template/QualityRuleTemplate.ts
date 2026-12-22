import {TemplateBase} from './TemplateBase.ts'

/**
 * 品质规则模板.
 */
export class QualityRuleTemplate extends TemplateBase {
    /**
     * 总品质.
     */
    Quality = 0

    /**
     * 最高等级.
     */
    MaxLevel = 0

    /**
     * 额外属性加成, 万分比.
     */
    AttrRate = 0

    /**
     * 升星与重复角色转换使用的星辉道具 ID.
     */
    UpgradeCostItemId = 0

    /**
     * 升到当前星级消耗的道具数量, 最低星级填 0.
     */
    UpgradeCostCount = 0

    /**
     * 该初始星级的一个重复角色可转换星辉数量.
     */
    DuplicateStarshineCount = 0
}

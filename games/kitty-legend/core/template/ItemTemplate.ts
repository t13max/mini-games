import {TemplateBase} from './TemplateBase.ts'

/**
 * 物品模板
 */
export class ItemTemplate extends TemplateBase {
    /**
     * 物品类型.
     */
    Type = 0

    /**
     * 物品品质.
     */
    Quality = 0

    /**
     * 物品名称.
     */
    Name = ''

    /**
     * 物品描述.
     */
    Desc = ''

    /**
     * 使用效果类型, 0 表示不可主动使用.
     */
    UseType = 0

    /**
     * 主动使用效果参数, 抽卡券格式为 PoolId*MinimumQuality.
     */
    UseParams = ''
}

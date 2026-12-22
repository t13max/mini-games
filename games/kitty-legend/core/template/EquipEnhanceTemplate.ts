import {TemplateBase} from './TemplateBase.ts'

/**
 * 装备强化规则模板.
 */
export class EquipEnhanceTemplate extends TemplateBase {
    /**
     * 强化后的目标等级.
     */
    Level = 0

    /**
     * 金币道具 ID.
     */
    CoinItemId = 0

    /**
     * 金币消耗数量.
     */
    CoinCount = 0

    /**
     * 强化材料道具 ID.
     */
    MaterialItemId = 0

    /**
     * 强化材料消耗数量.
     */
    MaterialCount = 0

    /**
     * 主属性相对基础值的累计加成, 百分比.
     */
    MainRate = 0

    /**
     * 本级是否强化一条次属性, 1 表示是.
     */
    EnhanceSubAttr = 0

    /**
     * 次属性相对基础值的加成, 百分比.
     */
    SubRate = 0
}

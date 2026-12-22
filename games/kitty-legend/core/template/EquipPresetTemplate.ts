import {TemplateBase} from './TemplateBase.ts'

/**
 * 确定属性的装备预设模板.
 */
export class EquipPresetTemplate extends TemplateBase {
    /**
     * 基础装备 ID.
     */
    EquipId = 0

    /**
     * 装备等级.
     */
    Level = 0

    /**
     * 主属性键.
     */
    MainAttrKey = 0

    /**
     * 主属性值.
     */
    MainAttrValue = 0

    /**
     * 次属性配置, 格式为 AttrKey*Value.
     */
    SubAttrs = ''

    /**
     * 已经强化的次属性键.
     */
    EnhancedSubAttrKeys: number[] = []

    /**
     * 装备预设描述.
     */
    Desc = ''
}

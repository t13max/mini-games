import {TemplateBase} from './TemplateBase.ts'

/**
 * 装备随机词条模板.
 */
export class EquipAffixTemplate extends TemplateBase {
    /**
     * 战斗属性键.
     */
    AttrKey = 0

    /**
     * 随机最小值.
     */
    MinValue = 0

    /**
     * 随机最大值.
     */
    MaxValue = 0

    /**
     * 可以作为主属性出现的槽位.
     */
    MainSlots: number[] = []

    /**
     * 可以作为次属性出现的槽位.
     */
    SubSlots: number[] = []
}

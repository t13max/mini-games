import {TemplateBase} from './TemplateBase.ts'

/**
 * 装备模板
 */
export class EquipTemplate extends TemplateBase {
    /**
     * 装备槽位.
     */
    Slot = 0

    /**
     * 套装 ID, 0 表示散件.
     */
    SuitId = 0

    /**
     * 装备名称.
     */
    Name = ''

    /**
     * 装备品质.
     */
    Quality = 0

    /**
     * 装备提供的效果.
     */
    EffectIds: number[] = []

    /**
     * 装备描述.
     */
    Desc = ''
}

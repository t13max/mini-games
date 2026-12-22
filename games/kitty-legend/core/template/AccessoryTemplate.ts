import {TemplateBase} from './TemplateBase.ts'

/**
 * 饰品模板.
 */
export class AccessoryTemplate extends TemplateBase {
    /**
     * 饰品效果 ID 列表.
     */
    EffectIds: number[] = []

    /**
     * 饰品提供的属性.
     */
    Attrs = ''

    /**
     * 饰品名称.
     */
    Name = ''

    /**
     * 饰品描述.
     */
    Desc = ''
}

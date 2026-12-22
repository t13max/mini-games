import {TemplateBase} from './TemplateBase.ts'

/**
 * 套装模板
 */
export class SuitTemplate extends TemplateBase {
    /**
     * 套装名称.
     */
    Name = ''

    /**
     * 2 件套效果 ID 集合.
     */
    Pieces2: number[] = []

    /**
     * 4 件套效果 ID 集合.
     */
    Pieces4: number[] = []

    /**
     * 套装描述.
     */
    Desc = ''
}

import {TemplateBase} from './TemplateBase.ts'

/**
 * 命座规则模板.
 */
export class ConstellationTemplate extends TemplateBase {
    /**
     * 单位 ID, 0 表示通用.
     */
    UnitId = 0

    /**
     * 命座等级.
     */
    Level = 0

    /**
     * 属性加成.
     */
    Attrs = ''

    /**
     * 战斗效果 ID 集合.
     */
    Effects: number[] = []
}

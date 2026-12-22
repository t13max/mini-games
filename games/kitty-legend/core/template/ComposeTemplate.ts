import {TemplateBase} from './TemplateBase.ts'

/**
 * 单位合成模板.
 */
export class ComposeTemplate extends TemplateBase {
    /**
     * 合成结果单位 ID.
     */
    ResultUnitId = 0

    /**
     * 材料单位 ID 列表.
     */
    CostUnitIds: number[] = []

    /**
     * 材料单位要求等级, 0 表示不限制.
     */
    RequiredLevel = 0

    /**
     * 材料单位要求总品质, 0 表示不限制.
     */
    RequiredQuality = 0
}

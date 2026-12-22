import {TemplateBase} from './TemplateBase.ts'

/**
 * 单位阶段提升模板.
 */
export class UnitStageTemplate extends TemplateBase {
    /**
     * 单位 ID.
     */
    UnitId = 0

    /**
     * 要求的当前阶段.
     */
    FromStage = 0

    /**
     * 提升后的阶段.
     */
    ToStage = 0

    /**
     * 消耗道具 ID 列表.
     */
    CostItemIds: number[] = []

    /**
     * 消耗道具数量列表.
     */
    CostCounts: number[] = []
}

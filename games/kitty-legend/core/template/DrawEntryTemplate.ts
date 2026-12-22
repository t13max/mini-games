import {TemplateBase} from './TemplateBase.ts'

/**
 * 抽卡池单位条目模板.
 */
export class DrawEntryTemplate extends TemplateBase {
    /**
     * 所属卡池 ID.
     */
    PoolId = 0

    /**
     * 单位 ID.
     */
    UnitId = 0

    /**
     * 单位品质.
     */
    Quality = 0

    /**
     * 随机权重.
     */
    Weight = 0
}

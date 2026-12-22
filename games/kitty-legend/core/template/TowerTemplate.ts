import {TemplateBase} from './TemplateBase.ts'

/**
 * 塔层模板.
 */
export class TowerTemplate extends TemplateBase {
    /**
     * 塔层.
     */
    Level = 0

    /**
     * 本层节点数量.
     */
    NodeCount = 0

    /**
     * 候选节点 ID 列表.
     */
    NodeIds: number[] = []

    /**
     * 候选节点权重.
     */
    Weights: number[] = []
}

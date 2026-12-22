import {TemplateBase} from './TemplateBase.ts'

/**
 * 奖励模板
 */
export class RewardTemplate extends TemplateBase {
    /**
     * 随机奖励描述列表.
     */
    Random: string[] = []

    /**
     * 随机奖励权重列表.
     */
    Weights: number[] = []

    /**
     * 必得奖励描述列表.
     */
    Guaranteed: string[] = []

    /**
     * 奖励用途描述.
     */
    Desc = ''
}

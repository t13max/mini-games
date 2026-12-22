import {OngoingCondition} from './OngoingCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 判断单位是否拥有指定模板的生效效果. 已耗尽的护盾不计入.
 */
export class Ongoing_4_BuffEffect extends OngoingCondition {
    constructor(
        ownerId: number,
        private readonly effectTemplateId: number,
        private readonly shouldExist: boolean,
        private readonly hasEffect: (templateId: number) => boolean
    ) {
        super(ConditionType.BuffEffect, ownerId)
    }

    /**
     * 参数为零时要求指定效果不存在.
     */
    override isMatch() {
        return this.hasEffect(this.effectTemplateId) === this.shouldExist
    }
}

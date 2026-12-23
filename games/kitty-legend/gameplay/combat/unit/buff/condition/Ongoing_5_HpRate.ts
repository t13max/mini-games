import * as BuffEffectCombatUtils from '../effect/BuffEffectCombatUtils.ts'
import {OngoingCondition} from './OngoingCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 判断当前生命比例是否达到指定阈值, 与跨越阈值时触发的事件条件分开.
 */
export class Ongoing_5_HpRate extends OngoingCondition {
    constructor(
        private readonly owner: {id: number; hp: number; maxHp: number},
        private readonly threshold: number,
        private readonly isBelow: boolean
    ) {
        super(ConditionType.HpRateState, owner.id)
    }

    /**
     * 默认判断小于等于阈值, 方向为零时判断大于等于阈值.
     */
    override isMatch() {
        if (this.owner.hp <= 0) return false
        const rate = BuffEffectCombatUtils.getHpRate(this.owner)
        return this.isBelow ? rate <= this.threshold : rate >= this.threshold
    }
}

import {OngoingCondition} from './OngoingCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 数值耗尽时满足的条件.
 */
export class Ongoing_2_Value extends OngoingCondition {
    private consumed = 0

    constructor(ownerId: number, readonly value: number) {
        super(ConditionType.Value, ownerId)
    }

    /**
     * 已消耗的数值.
     */
    get costValue() {
        return this.consumed
    }

    /**
     * 剩余数值.
     */
    get remaining() {
        return Math.max(0, Math.fround(this.value - this.consumed))
    }

    /**
     * 检查是否已经耗尽.
     */
    override isMatch() {
        return this.consumed >= this.value
    }

    /**
     * 记录本次消耗.
     */
    cost(delta: number) {
        this.consumed = Math.fround(this.consumed + delta)
    }
}

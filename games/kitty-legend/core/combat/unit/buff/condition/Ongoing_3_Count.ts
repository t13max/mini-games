import {OngoingCondition} from './OngoingCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 次数耗尽时满足的条件.
 */
export class Ongoing_3_Count extends OngoingCondition {
    private consumed = 0

    constructor(ownerId: number, readonly count: number) {
        super(ConditionType.Count, ownerId)
    }

    /**
     * 已消耗的次数.
     */
    get costCount() {
        return this.consumed
    }

    /**
     * 剩余次数.
     */
    get remaining() {
        return Math.max(0, this.count - this.consumed)
    }

    /**
     * 检查是否已经耗尽.
     */
    override isMatch() {
        return this.consumed >= this.count
    }

    /**
     * 记录本次消耗.
     */
    cost(count = 1) {
        this.consumed = this.consumed + count
    }
}

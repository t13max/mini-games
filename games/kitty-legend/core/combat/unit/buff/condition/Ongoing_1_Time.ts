import {OngoingCondition} from './OngoingCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 经过指定秒数后满足的条件.
 */
export class Ongoing_1_Time extends OngoingCondition {
    private extraDuration = 0

    private costTime = 0

    constructor(ownerId: number, private readonly duration: number) {
        super(ConditionType.Time, ownerId)
    }

    /**
     * 检查是否已经达到持续时间.
     */
    override isMatch() {
        return this.costTime >= this.getDuration()
    }

    /**
     * 累计经过时间.
     */
    override tick(deltaTime: number) {
        this.costTime = Math.fround(this.costTime + deltaTime)
    }

    /**
     * 调整持续时间.
     */
    changeDuration(delta: number) {
        this.extraDuration = Math.fround(this.extraDuration + delta)
    }

    /**
     * 取得调整后的总持续时间.
     */
    getDuration() {
        return Math.fround(this.duration + this.extraDuration)
    }

    /**
     * 迁移持续时间状态, 保留接收方模板中的基础时长.
     */
    migrateTo(target: Ongoing_1_Time) {
        target.extraDuration = this.extraDuration
        target.costTime = this.costTime
    }
}

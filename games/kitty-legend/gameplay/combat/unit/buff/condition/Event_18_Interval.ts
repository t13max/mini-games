import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

const f = Math.fround

/**
 * 按固定逻辑时间间隔重复满足的条件.
 */
export class Event_18_Interval extends EventCondition {
    private elapsed = 0

    private readonly interval: number

    // 参数单位为 0.01 秒.
    constructor(ownerId: number, key: string, centiseconds: number) {
        super(ConditionType.Interval, ownerId, key)
        if (!Number.isSafeInteger(centiseconds) || centiseconds <= 0) throw Error('固定间隔必须为正整数')
        this.interval = f(centiseconds / 100)
    }

    /**
     * 按固定 Tick 推进间隔计时. 同一帧可跨过多个周期.
     */
    override tick(deltaTime: number, _currentTime: number, match: () => void) {
        this.elapsed = f(this.elapsed + deltaTime)
        while (this.elapsed >= this.interval) {
            this.elapsed = f(this.elapsed - this.interval)
            match()
        }
    }
}

import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

const f = Math.fround

/**
 * 所属单位停止受伤指定时间后按固定间隔满足的条件.
 */
export class Event_27_OutOfCombatInterval extends EventCondition {
    private elapsed = 0

    private readonly delay: number

    private readonly interval: number

    private lastDamageTime: number

    // 参数格式为等待时间和触发间隔, 单位均为 0.01 秒.
    constructor(ownerId: number, key: string, delay: number, interval: number, currentTime: number) {
        super(ConditionType.OutOfCombatInterval, ownerId, key)
        if (!Number.isSafeInteger(delay) || !Number.isSafeInteger(interval) || delay < 0 || interval <= 0)
            throw Error('脱战等待不能小于 0, 触发间隔必须大于 0')
        this.delay = f(delay / 100)
        this.interval = f(interval / 100)
        this.lastDamageTime = currentTime
    }

    /**
     * 受到伤害时重新计时.
     */
    handleDamage(currentTime: number) {
        this.lastDamageTime = currentTime
        this.elapsed = 0
    }

    /**
     * 推进脱战和周期计时.
     */
    override tick(deltaTime: number, currentTime: number, match: () => void) {
        if (f(currentTime - this.lastDamageTime) < this.delay) return
        this.elapsed = f(this.elapsed + deltaTime)
        while (this.elapsed >= this.interval) {
            this.elapsed = f(this.elapsed - this.interval)
            match()
        }
    }
}

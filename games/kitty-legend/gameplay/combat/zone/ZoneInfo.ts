import type {ZoneTargetMode} from '../Enums.ts'
import {Constants} from '../Constants.ts'
import type {Position} from '../math/CombatVector3.ts'

/**
 * 周期领域的固定位置, 创建时的行动信息和剩余时间.
 */
export class ZoneInfo {
    /**
     * 剩余持续时间.
     */
    remaining: number

    /**
     * 触发间隔.
     */
    readonly interval: number

    /**
     * 周期计时器.
     */
    timer = 0

    constructor(
        readonly generatorId: number,
        readonly impactId: number,
        readonly center: Position,
        readonly radius: number,
        duration: number,
        interval: number,
        readonly targetMode: ZoneTargetMode,
        readonly actionId: number,
        readonly skillId: number
    ) {
        this.remaining = Math.fround(Math.max(Constants.TICK_INTERVAL, duration))
        this.interval = Math.fround(Math.max(Constants.TICK_INTERVAL, interval))
    }
}

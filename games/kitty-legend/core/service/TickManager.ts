import {ServiceBase} from './ServiceBase.ts'
/**
 * 每秒推进的固定逻辑帧数.
 */
export const TICK_RATE = 30
const TICK_INTERVAL = Math.fround(1 / TICK_RATE)

/**
 * 固定帧更新对象.
 */
export interface ITick {
    /**
     * 按固定时间步长推进一次.
     */
    tick(deltaTime: number): void
}

/**
 * 注册和注销固定 Tick 对象的宿主接口.
 */
export interface ITickRegistry {
    /**
     * 注册固定 Tick 对象.
     */
    register(tick: ITick): void

    /**
     * 注销固定 Tick 对象.
     */
    unregister(tick: ITick): void
}

/**
 * 按固定逻辑帧推进已注册对象. 累加与扣减沿用原版单精度.
 */
export class TickManager extends ServiceBase implements ITickRegistry {
    private accumulator = 0

    private ticks = new Set<ITick>()

    /**
     * 初始化逻辑帧状态.
     */
    override initialize() {
        this.accumulator = 0
    }

    /**
     * 关闭并清理全部逻辑帧对象.
     */
    override shutdown() {
        this.ticks.clear()
        this.accumulator = 0
    }

    /**
     * 注册逻辑帧对象, 同一对象只执行一次.
     */
    register(tick: ITick) {
        this.ticks.add(tick)
    }

    /**
     * 移除逻辑帧对象.
     */
    unregister(tick: ITick) {
        this.ticks.delete(tick)
    }

    /**
     * 按宿主提供的秒数推进固定逻辑帧. 每帧开始时确定本帧对象顺序.
     */
    update(deltaTime: number) {
        const next = Math.fround(this.accumulator + Math.fround(deltaTime))
        if (deltaTime < 0 || !Number.isFinite(next) || Math.fround(next - TICK_INTERVAL) === next)
            throw Error('逻辑帧时间无效')
        this.accumulator = next
        while (this.accumulator >= TICK_INTERVAL) {
            this.accumulator = Math.fround(this.accumulator - TICK_INTERVAL)
            for (const tick of [...this.ticks]) tick.tick(TICK_INTERVAL)
        }
    }
}

import {BtStatus} from './BtStatus.ts'
import type {IBtContext} from './IBtContext.ts'
import {BtNode} from './BtNode.ts'

/**
 * Tick 计数冷却装饰节点.
 *
 * 冷却期间(距上次成功不足 intervalTick 帧)返回 Failure,
 * 冷却就绪后执行子节点, 子节点 Success 时重置冷却计时器.
 *
 * 常用于限制攻击频率, 特技释放间隔等.
 *
 * 注意: 每个 MonsterEntity 持有独立的 AiBtModule / BT 实例, 因此此节点的
 * 内部状态(nextAllowedTick)是各怪物独立的, 不会相互干扰.
 */
export class CooldownTick<T extends IBtContext> extends BtNode<T> {
    // 下次允许执行的逻辑帧.
    private nextAllowedTick = 0

    constructor(
        private readonly intervalTick: number,
        private readonly child: BtNode<T>
    ) {
        super()
    }

    /**
     * 子节点成功后重置计时. 仍在执行时不触发冷却.
     */
    override tick(ctx: T) {
        if (ctx.tick < this.nextAllowedTick) return BtStatus.Failure
        const status = this.child.tick(ctx)
        if (status === BtStatus.Success) this.nextAllowedTick = ctx.tick + this.intervalTick
        return status
    }

    /**
     * 立即重置冷却, 如首领技能取消惩罚.
     */
    reset() {
        this.nextAllowedTick = 0
    }
}

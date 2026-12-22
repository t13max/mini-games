import {BtStatus} from './BtStatus.ts'
import type {IBtContext} from './IBtContext.ts'
import {BtNode} from './BtNode.ts'

/**
 * 重复装饰节点(Repeater).
 *
 *   count > 0  — 子节点最多执行 count 次(一帧内多次调用)
 *   count = -1 — 无限重复(始终返回 Running, 需外部打断)
 *
 * 每次重复内子节点执行完成(Success 或 Failure)后立即再次执行.
 * 达到次数后:
 *   stopOnFailure = true  → 任意一次 Failure 立即停止并返回 Failure
 *   stopOnFailure = false → 忽略 Failure, 全部完成后返回 Success
 *
 * 常用于连段攻击, 多次尝试等场景.
 */
export class Repeater<T extends IBtContext> extends BtNode<T> {

    constructor(private readonly count: number, private readonly child: BtNode<T>, private readonly stopOnFailure = false) {
        super()
    }

    /**
     * 无限模式每帧只执行一次, 返回运行中保持循环.
     */
    override tick(ctx: T) {
        for (let executed = 0; this.count < 0 || executed < this.count; executed++) {
            const status = this.child.tick(ctx)
            if (status === BtStatus.Running || (status === BtStatus.Failure && this.stopOnFailure)) return status
            if (this.count < 0) return BtStatus.Running
        }
        return BtStatus.Success
    }
}

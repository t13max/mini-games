import {BtStatus} from './BtStatus.ts'
import type {IBtContext} from './IBtContext.ts'
import {BtNode} from './BtNode.ts'

/**
 * 反转装饰节点(Inverter / NOT).
 *
 *   Success → Failure
 *   Failure → Success
 *   Running → Running(不影响)
 *
 * 用于将条件取反, 如"没有目标时才执行".
 */
export class Inverter<T extends IBtContext> extends BtNode<T> {

    constructor(private readonly child: BtNode<T>) {
        super()
    }

    /**
     * 反转成功与失败, 保留运行中状态.
     */
    override tick(ctx: T) {
        const status = this.child.tick(ctx)
        if (status === BtStatus.Running) return status
        return status === BtStatus.Success ? BtStatus.Failure : BtStatus.Success
    }
}

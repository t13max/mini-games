import {BtStatus} from './BtStatus.ts'
import type {IBtContext} from './IBtContext.ts'
import {BtNode} from './BtNode.ts'

/**
 * 顺序节点(Sequence / AND).
 *
 * 按顺序依次 Tick 子节点:
 *   - 遇到 Failure  → 立即返回 Failure(短路)
 *   - 遇到 Running  → 立即返回 Running(等待下一帧继续)
 *   - 全部 Success  → 返回 Success
 *
 * 每次 Tick 都从第一个子节点重新开始(反应式: 条件随时重验).
 * 适合表示"先满足条件 A, 再执行动作 B"的逻辑.
 */
export class Sequence<T extends IBtContext> extends BtNode<T> {

    private readonly children: BtNode<T>[]

    constructor(...children: BtNode<T>[]) {
        super()
        this.children = children
    }

    /**
     * 每帧从第一个子节点开始, 遇到需要短路的状态立即返回.
     */
    override tick(ctx: T) {
        for (const child of this.children) {
            const status = child.tick(ctx)
            if (status !== BtStatus.Success) return status
        }
        return BtStatus.Success
    }
}

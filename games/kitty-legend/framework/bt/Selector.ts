import {BtStatus} from './BtStatus.ts'
import type {IBtContext} from './IBtContext.ts'
import {BtNode} from './BtNode.ts'

/**
 * 选择节点(Selector / OR / Priority Selector).
 *
 * 按顺序依次 Tick 子节点:
 *   - 遇到 Success  → 立即返回 Success(短路)
 *   - 遇到 Running  → 立即返回 Running
 *   - 全部 Failure  → 返回 Failure
 *
 * 每次 Tick 都从优先级最高(索引0)的子节点重新尝试(优先级选择器语义).
 * 适合表示"尝试 A, 不行试 B, 再不行试 C"的降级逻辑.
 *
 * 示例(近战怪 AI 根节点):
 *   Selector( 战斗序列, 追击序列, 搜寻序列, 巡逻动作 )
 */
export class Selector<T extends IBtContext> extends BtNode<T> {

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
            if (status !== BtStatus.Failure) return status
        }
        return BtStatus.Failure
    }
}

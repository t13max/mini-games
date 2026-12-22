import {BtStatus} from './BtStatus.ts'
import type {IBtContext} from './IBtContext.ts'
import {BtNode} from './BtNode.ts'

/**
 * 并行节点汇总策略, 默认要求全部成功.
 */
export enum ParallelPolicy {
    RequireAll,
    RequireOne
}

/**
 * 并行节点(Parallel).
 *
 * 每次 Tick 所有子节点都会执行(无短路).
 * 汇总策略由 ParallelPolicy 控制:
 *
 *   RequireAll  — 全部 Success 才返回 Success, 任意 Failure 返回 Failure
 *   RequireOne  — 任意 Success 即返回 Success, 全部 Failure 才返回 Failure
 *
 * 若有子节点 Running, 且汇总结果暂无定论, 返回 Running.
 *
 * 常见用途: 同时维持多个持续行为(如边追击边检查环境音计时器).
 */
export class Parallel<T extends IBtContext> extends BtNode<T> {

    private readonly children: BtNode<T>[]

    private readonly policy: ParallelPolicy

    constructor(...children: BtNode<T>[])

    constructor(policy: ParallelPolicy, ...children: BtNode<T>[])

    constructor(...args: (ParallelPolicy | BtNode<T>)[]) {
        super()
        this.policy = typeof args[0] === 'number' ? args[0] : ParallelPolicy.RequireAll
        this.children = args.filter((item): item is BtNode<T> => typeof item !== 'number')
    }

    /**
     * 所有子节点都执行后再汇总, 不提前短路.
     */
    override tick(ctx: T) {
        const states = this.children.map(child => child.tick(ctx))
        const decisive = this.policy === ParallelPolicy.RequireAll ? BtStatus.Failure : BtStatus.Success
        if (states.includes(decisive)) return decisive
        if (states.includes(BtStatus.Running)) return BtStatus.Running
        return this.policy === ParallelPolicy.RequireAll ? BtStatus.Success : BtStatus.Failure
    }
}

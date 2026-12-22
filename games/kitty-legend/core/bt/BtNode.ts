import {BtStatus} from './BtStatus.ts'
import type {IBtContext} from './IBtContext.ts'

/**
 * 行为树节点抽象基类.
 *
 * 所有节点(复合, 装饰, 叶节点)均继承此类.
 * 每次 Tick 调用均从根节点开始, 无记忆地重新评估(反应式 BT).
 * 优点: 条件随时重新检验, 状态切换立即生效, 代码简单.
 * 缺点: 每帧重新遍历, 对超深树略有性能压力(百节点以内可忽略不计).
 */
export abstract class BtNode<T extends IBtContext = IBtContext> {

    /**
     * 执行本节点逻辑, 返回执行结果.
     */
    abstract tick(ctx: T): BtStatus

    /**
     * 用函数创建条件节点, true 返回成功, false 返回失败.
     */
    static cond<T extends IBtContext>(predicate: (ctx: T) => boolean): BtNode<T> {
        return new BtCondition(predicate)
    }

    /**
     * 用函数创建动作节点. 无返回值时始终返回成功.
     */
    static act<T extends IBtContext>(action: (ctx: T) => BtStatus | void): BtNode<T> {
        return new BtAction(ctx => action(ctx) ?? BtStatus.Success)
    }
}

/**
 * 动作叶节点(Action Leaf).
 *
 * 包装一个 Func<BtContext, BtStatus>,
 * 直接将 lambda 的返回值作为节点结果.
 *
 * 通常通过 BtNode.act 静态工厂创建.
 *
 * 示例:
 *   BtNode.act(ctx => { ctx.self.stop(); return BtStatus.Success; })
 */
export class BtAction<T extends IBtContext> extends BtNode<T> {

    constructor(private readonly action: (ctx: T) => BtStatus) {
        super()
    }

    /**
     * 直接返回动作的执行结果.
     */
    override tick(ctx: T) {
        return this.action(ctx)
    }
}

/**
 * 条件叶节点(Condition Leaf).
 *
 * 包装一个 Func<BtContext, bool>:
 *   返回 true  → BtStatus.Success
 *   返回 false → BtStatus.Failure
 *
 * 通常通过 BtNode.cond 静态工厂创建.
 */
export class BtCondition<T extends IBtContext> extends BtNode<T> {

    constructor(private readonly predicate: (ctx: T) => boolean) {
        super()
    }

    /**
     * 将条件判断转换为节点状态.
     */
    override tick(ctx: T) {
        return this.predicate(ctx) ? BtStatus.Success : BtStatus.Failure
    }
}

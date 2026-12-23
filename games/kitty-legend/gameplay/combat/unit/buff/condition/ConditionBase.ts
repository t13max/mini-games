import type {ConditionType} from './ConditionType.ts'

/**
 * 条件接口. 条件绑定到一个战斗单位, 不跨上下文共享.
 */
export interface ICondition {
    /**
     * 条件类型.
     */
    readonly type: ConditionType

    /**
     * 条件持有者编号.
     */
    readonly ownerId: number
}

/**
 * 每个触发器独占一份条件状态, 计时和生命阈值不能跨单位复用.
 */
export abstract class ConditionBase implements ICondition {
    protected constructor(readonly type: ConditionType, readonly ownerId: number) {}

    /**
     * 按逻辑时间推进条件. 非计时条件由相应事件触发.
     */
    tick(_deltaTime: number, _currentTime: number, _match: () => void) {}
}

import {ConditionBase, type ICondition} from './ConditionBase.ts'

/**
 * 持续条件接口. 每个实例只属于一次效果挂载.
 */
export interface IOngoingCondition extends ICondition {
    /**
     * 推进本次条件的运行状态.
     */
    tick(deltaTime: number): void

    /**
     * 检查条件是否已经满足.
     */
    isMatch(): boolean
}

/**
 * 每帧按当前状态判断的持续条件.
 */
export abstract class OngoingCondition extends ConditionBase implements IOngoingCondition {
    /**
     * 数值与次数由对应效果主动消耗, 默认不随时间变化.
     */
    override tick(_deltaTime: number) {}

    /**
     * 检查条件是否已经满足.
     */
    abstract isMatch(): boolean
}

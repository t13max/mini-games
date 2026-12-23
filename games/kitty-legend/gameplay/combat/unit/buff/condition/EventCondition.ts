import type {TriggerContext} from '../../../context/CombatTriggerContext.ts'
import type {ConditionEvent} from './ConditionEvent.ts'
import {ConditionBase, type ICondition} from './ConditionBase.ts'
import type {ConditionType} from './ConditionType.ts'

/**
 * 事件条件接口.
 */
export interface IEventCondition extends ICondition {
    /**
     * 注册条件匹配回调.
     */
    register(handler: (context: TriggerContext) => void): void

    /**
     * 推进需要固定 Tick 的事件条件.
     */
    tick(deltaTime: number, currentTime: number, match: () => void): void

    /**
     * 注销条件匹配回调.
     */
    unregister(): void
}

/**
 * 按同步事件匹配的被动条件.
 */
export abstract class EventCondition extends ConditionBase implements IEventCondition {
    private handler?: (context: TriggerContext) => void

    /**
     * 注册匹配回调.
     */
    register(handler: (context: TriggerContext) => void) {
        this.handler = handler
    }

    /**
     * 检查并派发命中的事件.
     */
    match(context: TriggerContext) {
        this.handler?.(context)
    }

    /**
     * 注销匹配回调.
     */
    unregister() {
        this.handler = undefined
    }

    constructor(type: ConditionType, ownerId: number, readonly key: string) {
        super(type, ownerId)
    }

    /**
     * 无参事件只比较类型, 有参事件由具体条件继续筛选.
     */
    matches(event: ConditionEvent) {
        return event.type === this.type
    }
}

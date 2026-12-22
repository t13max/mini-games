import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'
import type {ConditionEvent} from './ConditionEvent.ts'

/**
 * 所属单位指定通用层数变化时满足的条件.
 */
export class Event_23_StackChanged extends EventCondition {
    private readonly effectTemplateId: number

    private readonly onlyConsumed: boolean

    /**
     * 创建层数变化条件. 参数格式为 BuffEffectTemplateId,OnlyConsumed.
     */
    constructor(ownerId: number, key: string, args: number[]) {
        super(ConditionType.StackChanged, ownerId, key)
        if (!Number.isSafeInteger(args[0]) || (args.length > 1 && !Number.isSafeInteger(args[1])))
            throw Error('层数条件参数无效')
        this.effectTemplateId = args[0]!
        this.onlyConsumed = !!args[1]
    }

    /**
     * 判断本次事件是否符合配置的触发条件.
     */
    override matches(event: ConditionEvent) {
        return (
            event.type === ConditionType.StackChanged &&
            this.effectTemplateId === event.effectTemplateId &&
            (!this.onlyConsumed || event.isConsumed)
        )
    }
}

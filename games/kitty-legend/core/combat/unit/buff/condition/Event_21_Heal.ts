import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'
import type {ConditionEvent} from './ConditionEvent.ts'

/**
 * 所属单位造成或受到治疗时满足的条件.
 */
export class Event_21_Heal extends EventCondition {
    private readonly dealt: boolean

    /**
     * 创建治疗条件. 参数 0 表示受到治疗, 1 表示造成治疗.
     */
    constructor(ownerId: number, key: string, args: number[]) {
        super(ConditionType.Heal, ownerId, key)
        if (![0, 1].includes(args[0] ?? 0)) throw Error('治疗关系无效')
        this.dealt = args[0] === 1
    }

    /**
     * 判断本次事件是否符合配置的触发条件.
     */
    override matches(event: ConditionEvent) {
        return event.type === ConditionType.Heal && this.dealt === event.dealt
    }
}

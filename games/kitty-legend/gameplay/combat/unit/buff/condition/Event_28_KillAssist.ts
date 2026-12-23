import {KillAssistType} from '../../../Enums.ts'
import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'
import type {ConditionEvent} from './ConditionEvent.ts'

/**
 * 所属单位完成击杀或助攻时满足的条件.
 */
export class Event_28_KillAssist extends EventCondition {
    private readonly isKill: boolean

    /**
     * 创建击杀助攻条件. 参数 1 表示击杀, 2 表示助攻.
     */
    constructor(ownerId: number, key: string, args: number[]) {
        super(ConditionType.KillAssist, ownerId, key)
        if (args[0] !== KillAssistType.Kill && args[0] !== KillAssistType.Assist) throw Error('击杀助攻关系无效')
        this.isKill = args[0] === KillAssistType.Kill
    }

    /**
     * 判断本次事件是否符合配置的触发条件.
     */
    override matches(event: ConditionEvent) {
        return event.type === ConditionType.KillAssist && this.isKill === event.isKill
    }
}

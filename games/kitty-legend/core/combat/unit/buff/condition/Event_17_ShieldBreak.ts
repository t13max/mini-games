import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 所属单位护盾破碎时满足的条件.
 */
export class Event_17_ShieldBreak extends EventCondition {

    /**
     * 创建护盾破碎条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.ShieldBreak, ownerId, key)
    }
}

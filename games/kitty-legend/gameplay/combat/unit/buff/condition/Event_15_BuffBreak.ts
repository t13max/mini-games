import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 所属单位的 Buff 被成功驱散时满足的条件.
 */
export class Event_15_BuffBreak extends EventCondition {

    /**
     * 创建 Buff 驱散条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.BuffBreak, ownerId, key)
    }
}

import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 所属单位造成暴击时满足的条件.
 */
export class Event_12_Critical extends EventCondition {

    /**
     * 创建暴击条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.Critical, ownerId, key)
    }
}

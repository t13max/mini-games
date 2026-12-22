import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 所属单位成功处决目标时满足的条件.
 */
export class Event_22_ExecuteSuccess extends EventCondition {

    /**
     * 创建处决成功条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.ExecuteSuccess, ownerId, key)
    }
}

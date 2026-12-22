import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 所属单位成功闪避时满足的条件.
 */
export class Event_20_Dodge extends EventCondition {

    /**
     * 创建闪避条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.Dodge, ownerId, key)
    }
}

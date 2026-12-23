import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 所属单位复活完成时满足的条件.
 */
export class Event_26_Respawned extends EventCondition {

    /**
     * 创建复活完成条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.Respawned, ownerId, key)
    }
}

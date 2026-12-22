import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * Buff 挂载后立即满足的条件.
 */
export class Event_0_Direct extends EventCondition {

    /**
     * 创建立即满足条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.Direct, ownerId, key)
    }
}

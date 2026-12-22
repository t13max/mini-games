import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 所属单位的一次性死亡保护被消耗时满足的条件.
 */
export class Event_25_DeathProtectionConsumed extends EventCondition {

    /**
     * 创建死亡保护消耗条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.DeathProtectionConsumed, ownerId, key)
    }
}

import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 所属单位受到的单次伤害被上限保护时满足的条件.
 */
export class Event_29_DamageCapped extends EventCondition {

    /**
     * 创建单次伤害上限保护条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.DamageCapped, ownerId, key)
    }
}

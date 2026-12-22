import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 所属单位需要结算一次攻击特效时满足的条件.
 */
export class Event_30_AttackEffect extends EventCondition {

    /**
     * 创建攻击特效条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.AttackEffect, ownerId, key)
    }
}

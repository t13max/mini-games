import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 战斗完成全部单位初始化后开始时满足的条件.
 */
export class Event_24_CombatStarted extends EventCondition {

    /**
     * 创建战斗开始条件.
     */
    constructor(ownerId: number, key: string) {
        super(ConditionType.CombatStarted, ownerId, key)
    }
}

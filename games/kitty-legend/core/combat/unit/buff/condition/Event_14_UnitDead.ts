import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'
import type {ConditionEvent} from './ConditionEvent.ts'
import {DeathRelation} from './ConditionEvent.ts'

/**
 * 所属单位死亡时满足的条件.
 */
export class Event_14_UnitDead extends EventCondition {
    private readonly relation: DeathRelation

    /**
     * 创建单位死亡条件.
     */
    constructor(ownerId: number, key: string, args: number[]) {
        super(ConditionType.UnitDead, ownerId, key)
        this.relation = args[0] ?? DeathRelation.Self
        if (!Object.hasOwn(DeathRelation, this.relation)) throw Error('阵亡事件关系无效')
    }

    /**
     * 判断本次事件是否符合配置的触发条件.
     */
    override matches(event: ConditionEvent) {
        return event.type === ConditionType.UnitDead && event.relation === this.relation
    }
}

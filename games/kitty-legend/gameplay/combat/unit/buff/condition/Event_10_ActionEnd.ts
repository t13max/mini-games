import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'
import type {ConditionEvent} from './ConditionEvent.ts'
import {SkillType} from '../../skill/SkillType.ts'

/**
 * 所属单位完成一次技能行动时满足的条件.
 */
export class Event_10_ActionEnd extends EventCondition {
    private readonly skillType: number

    /**
     * 创建行动结束条件.
     */
    constructor(ownerId: number, key: string, args: number[]) {
        super(ConditionType.ActionEnd, ownerId, key)
        this.skillType = args[0] ?? 0
        if (this.skillType !== 0 && !Object.hasOwn(SkillType, this.skillType)) throw Error('行动结束条件的技能类型无效')
    }

    /**
     * 判断本次事件是否符合配置的触发条件.
     */
    override matches(event: ConditionEvent) {
        return event.type === ConditionType.ActionEnd && (!this.skillType || this.skillType === event.skillType)
    }
}

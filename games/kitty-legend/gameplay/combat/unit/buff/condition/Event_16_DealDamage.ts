import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'
import type {ConditionEvent} from './ConditionEvent.ts'

/**
 * 所属单位造成符合过滤条件的伤害时满足的条件.
 */
export class Event_16_DealDamage extends EventCondition {
    private readonly damageSource: number

    private readonly skillType: number

    /**
     * 创建造成伤害条件. 参数格式为 DamageSource,SkillType, 0 表示不过滤.
     */
    constructor(ownerId: number, key: string, args: number[]) {
        super(ConditionType.DealDamage, ownerId, key)
        this.damageSource = Number.isNaN(args[0]) ? -1 : (args[0] ?? -1)
        this.skillType = args[1] || 0
        if (!Number.isInteger(this.damageSource) || !Number.isInteger(this.skillType))
            throw Error('伤害来源或技能类型无效')
    }

    /**
     * 判断本次事件是否符合配置的触发条件.
     */
    override matches(event: ConditionEvent) {
        return (
            event.type === ConditionType.DealDamage &&
            (this.damageSource < 0 || this.damageSource === event.damageSource) &&
            (!this.skillType || this.skillType === event.skillType)
        )
    }
}

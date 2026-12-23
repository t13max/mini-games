import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'
import type {ConditionEvent} from './ConditionEvent.ts'
import {DamageType} from '../../../damage/Enums.ts'

/**
 * 所属单位受到伤害时满足的条件.
 */
export class Event_13_BeDamage extends EventCondition {
    private readonly damageSource: number

    private readonly skillType: number

    private readonly damageType: DamageType

    /**
     * 创建受伤条件.
     */
    constructor(ownerId: number, key: string, args: number[]) {
        super(ConditionType.BeDamage, ownerId, key)
        this.damageSource = Number.isNaN(args[0]) ? -1 : (args[0] ?? -1)
        this.skillType = args[1] || 0
        if (!Number.isInteger(this.damageSource) || !Number.isInteger(this.skillType))
            throw Error('伤害来源或技能类型无效')
        this.damageType = args[2] || DamageType.Auto
        if (!Number.isInteger(this.damageType)) throw Error('伤害类型无效')
    }

    /**
     * 判断本次事件是否符合配置的触发条件.
     */
    override matches(event: ConditionEvent) {
        return (
            event.type === ConditionType.BeDamage &&
            (this.damageSource < 0 || this.damageSource === event.damageSource) &&
            (!this.skillType || this.skillType === event.skillType) &&
            (this.damageType === DamageType.Auto || this.damageType === event.damageType)
        )
    }
}

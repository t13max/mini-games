import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'
import type {ConditionEvent} from './ConditionEvent.ts'
import {AttrKey} from '../../attr/AttrKey.ts'
import {ConditionCompare} from './ConditionCompare.ts'

/**
 * 所属单位的指定属性满足比较规则时触发的条件.
 */
export class Event_11_Attribute extends EventCondition {
    private readonly attrKey: AttrKey

    private readonly compare: ConditionCompare

    private readonly value: number

    private readonly changeDirection: number

    /**
     * 创建属性比较条件, 参数格式为 AttrKey,Compare,Value.
     */
    constructor(ownerId: number, key: string, args: number[]) {
        super(ConditionType.Attribute, ownerId, key)
        if (args.length < 3 || args.length > 4) throw Error('属性条件参数数量无效')
        this.attrKey = args[0]!
        this.compare = args[1]!
        this.value = Math.fround(args[2]!)
        this.changeDirection = args[3] ?? 0
        if (
            !Object.hasOwn(AttrKey, this.attrKey) ||
            !Object.hasOwn(ConditionCompare, this.compare) ||
            !Number.isFinite(this.value) ||
            ![-1, 0, 1].includes(this.changeDirection)
        )
            throw Error('属性条件参数无效')
    }

    /**
     * 判断本次事件是否符合配置的触发条件.
     */
    override matches(event: ConditionEvent) {
        if (event.type !== ConditionType.Attribute || event.attrKey !== this.attrKey) return false
        const delta = Math.fround(event.newValue - event.oldValue)
        if ((this.changeDirection < 0 && delta >= 0) || (this.changeDirection > 0 && delta <= 0)) return false
        switch (this.compare) {
            case ConditionCompare.Greater:
                return event.newValue > this.value
            case ConditionCompare.Less:
                return event.newValue < this.value
            case ConditionCompare.Equal:
                return Math.abs(event.newValue - this.value) <= 2 ** -149
        }
    }
}

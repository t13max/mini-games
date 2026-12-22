import * as BuffEffectCombatUtils from '../effect/BuffEffectCombatUtils.ts'
import {EventCondition} from './EventCondition.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 生命比例条件所需的最小单位状态.
 */
export interface Health {
    /**
     * 单位实例编号.
     */
    readonly id: number

    /**
     * 当前生命值.
     */
    readonly hp: number

    /**
     * 生命值上限.
     */
    readonly maxHp: number
}

/**
 * 所属单位生命比例跨越指定阈值时满足的条件.
 */
export class Event_19_HpRate extends EventCondition {
    private wasBelow: boolean

    constructor(private readonly owner: Health, key: string, private readonly threshold: number) {
        super(ConditionType.HpRate, owner.id, key)
        if (!Number.isFinite(threshold)) throw Error('生命比例条件缺少阈值')
        this.wasBelow = BuffEffectCombatUtils.getHpRate(this.owner) <= threshold
    }

    /**
     * 当前生命或生命上限变化时, 仅从阈值上方进入下方才触发.
     */
    handleAttributeUpdate(match: (value: number) => void) {
        const rate = BuffEffectCombatUtils.getHpRate(this.owner)
        const below = rate <= this.threshold
        const crossed = below && !this.wasBelow
        this.wasBelow = below
        if (crossed) {
            match(rate)
            this.wasBelow = below
        }
    }
}

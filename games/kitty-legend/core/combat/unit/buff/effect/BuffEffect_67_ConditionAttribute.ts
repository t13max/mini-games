import {ConditionFactory} from '../condition/ConditionFactory.ts'
import {OngoingCondition} from '../condition/OngoingCondition.ts'
import type {BuffEffectTemplate} from '../../../../template/BuffEffectTemplate.ts'
import {BuffEffectBase, type BuffEffectHost} from './BuffEffectBase.ts'
import {AttrUtils} from '../../attr/AttrUtils.ts'

/**
 * 仅在持续条件满足期间提供属性, 条件变化时只处理差值.
 */
export class BuffEffect_67_ConditionAttribute extends BuffEffectBase {
    private readonly condition: OngoingCondition

    private readonly attributes: ReturnType<typeof AttrUtils.parse>

    private applied = false

    constructor(template: BuffEffectTemplate, host: BuffEffectHost) {
        super(template, host)
        const condition = ConditionFactory.createCondition(
            host.target,
            template.Param12,
            0,
            id => host.hasEffect(id),
            host.conditions
        )
        if (!(condition instanceof OngoingCondition)) throw Error('条件属性的 Param12 必须为持续条件')
        this.condition = condition
        this.attributes = AttrUtils.parse(template.Param11)
    }

    protected override onActive() {
        this.apply(this.condition.isMatch())
    }

    protected override onInactive() {
        this.apply(false)
    }

    /**
     * 推进持续条件并同步属性.
     */
    override tick(deltaTime: number) {
        this.condition.tick(deltaTime)
        this.apply(this.condition.isMatch())
    }

    private apply(enabled: boolean) {
        if (this.applied === enabled) return
        this.host.modify(this.attributes, enabled ? 1 : -1)
        this.applied = enabled
    }
}

import {BuffEffect_46_ShieldBoost} from './BuffEffect_46_ShieldBoost.ts'
import {Constants} from '../../../Constants.ts'
import {AttrKey} from '../../attr/AttrKey.ts'
import {Ongoing_2_Value} from '../condition/Ongoing_2_Value.ts'
import {ShieldEffectBase} from './IShieldEffect.ts'

const f = Math.fround

/**
 * 普通护盾. 挂载时根据配置属性和施加者治疗加成确定容量.
 */
export class BuffEffect_11_Shield extends ShieldEffectBase {
    private capacity?: Ongoing_2_Value

    /**
     * 数值耗尽时满足移除条件.
     */
    get value() {
        return this.capacity
    }

    /**
     * 当前可吸收伤害.
     */
    get remaining() {
        return this.capacity?.remaining ?? 0
    }

    protected override onActive() {
        const {target, generator} = this.host
        const template = this.template
        const source = template.Param4 === 1 && generator.hp > 0 ? generator : target
        const attr = this.getAttribute(source, template.Param2)
        const bonus = generator.hp > 0 ? this.getAttribute(generator, AttrKey.HealBonus) : 0
        let multiplier = 1
        for (const {runtime} of target.equipment) {
            if (runtime instanceof BuffEffect_46_ShieldBoost) multiplier = f(multiplier * runtime.getMultiplier())
        }
        const base = f(template.Param3 + f(f(attr * template.Param1) / Constants.MAX_RATE))
        let value = Math.floor(f(f(base * f(1 + f(bonus / Constants.MAX_RATE))) * multiplier))
        if (template.Param5 > 0) {
            const missing = target.maxHp <= 0 ? 0 : Math.max(0, f(1 - f(target.hp / target.maxHp)))
            value = Math.floor(f(value * f(1 + f(f(missing * template.Param5) / Constants.MAX_RATE))))
        }
        this.capacity = new Ongoing_2_Value(target.id, value)
    }

    /**
     * 消耗护盾, 在下一逻辑帧统一处理到期移除.
     */
    override cost(value: number) {
        this.capacity?.cost(value)
    }
}

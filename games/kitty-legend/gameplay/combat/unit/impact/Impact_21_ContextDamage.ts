import {DamageMode} from '../../damage/Enums.ts'
import {ImpactBase} from './ImpactBase.ts'
import {Constants} from '../../Constants.ts'

const f = Math.fround

/**
 * 按触发上下文数值的指定比例造成伤害.
 * 创建上下文数值伤害. Param1 为比例, Param2 为伤害类型, Param3 为伤害来源, Param4 表示是否无视护盾.
 */
export class Impact_21_ContextDamage extends ImpactBase {
    /**
     * 执行上下文数值伤害.
     */
    override execute() {
        const {unit, context, action, targets, dealDamage} = this.execution
        const template = this.template
        for (const target of targets) {
            const base = f(f(context.trigger.current.value * template.Param1) / Constants.MAX_RATE)
            if (base > 0) dealDamage(unit, target, action, base, template.Param2, 0, DamageMode.Reflect)
        }
    }
}

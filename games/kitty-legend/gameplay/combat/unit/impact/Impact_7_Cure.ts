import {CureValueSource} from '../../Enums.ts'
import {ImpactBase} from './ImpactBase.ts'
import {BuffEffect_30_CureModify} from '../buff/effect/BuffEffect_30_CureModify.ts'
import {Constants} from '../../Constants.ts'

const f = Math.fround

/**
 * 治疗
 * Param1 指定治疗来源, 见 CureValueSource.
 */
export class Impact_7_Cure extends ImpactBase {
    /**
     * 执行治疗.
     */
    override execute() {
        const {unit, context, action, targets, buffs, heal} = this.execution
        const template = this.template
        for (const target of targets) {
            let amount: number
            switch (template.Param1) {
                case CureValueSource.HpLimitIncrease:
                    amount = unit.maxHp - this.execution.initialMaxHp
                    break
                case CureValueSource.TargetAttribute:
                    amount = this.attributeOf(target, template.Param3)
                    break
                case CureValueSource.CasterAttribute:
                    amount = this.attributeOf(unit, template.Param3)
                    break
                case CureValueSource.TriggerValue:
                    amount = context.trigger.current.value
                    break
                case CureValueSource.TargetAttributeTimesTrigger:
                    amount = f(this.attributeOf(target, template.Param3) * context.trigger.current.value)
                    break
                default:
                    throw Error('治疗效果数值来源无效 ' + template.Id)
            }
            amount = f(f(amount * template.Param2) / Constants.MAX_RATE)
            if (amount <= 0) continue
            for (const modifier of buffs.getBuffEffectList(target, BuffEffect_30_CureModify)) {
                amount = f(amount * f(1 + f(modifier.rate / Constants.MAX_RATE)))
            }
            heal(unit, target, action, amount)
        }
    }
}

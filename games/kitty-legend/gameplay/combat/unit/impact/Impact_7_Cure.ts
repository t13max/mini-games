import {CureValueSource} from '../../Enums.ts'
import {ImpactBase} from './ImpactBase.ts'
import {BuffEffect_30_CureModify} from '../buff/effect/BuffEffect_30_CureModify.ts'
import {Constants} from '../../Constants.ts'

const f = Math.fround

/**
 * 治疗
 * 创建治疗效果. Param1 为 0 目标属性, 1 发起者属性, 2 触发上下文数值, 3 目标属性乘触发值.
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

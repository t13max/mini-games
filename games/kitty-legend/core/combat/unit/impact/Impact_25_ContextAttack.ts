import {ImpactBase} from './ImpactBase.ts'

const f = Math.fround

/**
 * 按触发值倍乘施法者属性造成伤害.
 * 创建上下文倍率伤害. Param1 为缩放属性, Param2 为每点触发值倍率, Param3 为伤害类型.
 */
export class Impact_25_ContextAttack extends ImpactBase {
    /**
     * 执行上下文倍率伤害.
     */
    override execute() {
        const {unit, context, action, targets, dealDamage} = this.execution
        const template = this.template
        for (const target of targets) {
            const base = f(
                f(this.attributeOf(unit, template.Param1) * f(context.trigger.current.value * template.Param2)) / 100
            )
            dealDamage(unit, target, action, base, template.Param3, 0)
        }
    }
}

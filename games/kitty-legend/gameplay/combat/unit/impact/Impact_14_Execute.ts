import {OnBubbleTipsEvent} from '../../event/Events.ts'
import {ImpactBase} from './ImpactBase.ts'
import {TipsType} from '../../tips/TipsType.ts'
import {DamageMode, DamageType} from '../../damage/Enums.ts'

const f = Math.fround

/**
 * 处决低生命非 Boss 目标.
 * 创建处决效果.
 */
export class Impact_14_Execute extends ImpactBase {
    /**
     * 执行生命阈值判断和处决.
     */
    override execute() {
        const {unit, context, action, targets, dealDamage} = this.execution
        const template = this.template
        for (const target of targets) {
            const hpRate = f(f(target.hp * 100) / target.maxHp)
            const threshold = template.Param5 ? f(context.trigger.current.value * template.Param1) : template.Param1
            if (!target.template.Boss && (threshold <= 0 || hpRate <= threshold)) {
                context.combatEventBus.on(new OnBubbleTipsEvent(target.id, TipsType.UnitForceDead, action))
                dealDamage(unit, target, action, target.hp, DamageType.True, 0, DamageMode.Execution)
            }
        }
    }
}

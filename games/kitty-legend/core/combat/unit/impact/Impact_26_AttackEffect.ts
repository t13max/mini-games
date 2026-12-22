import {OnAttackEffectEvent} from '../../event/Events.ts'
import {ImpactBase} from './ImpactBase.ts'

/**
 * 额外结算一次攻击特效, 不重复普攻本体.
 * 创建额外攻击特效结算.
 * 发布额外攻击特效结算事件.
 */
export class Impact_26_AttackEffect extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {context, unit, action, targets} = this.execution
        context.combatEventBus.on(
            new OnAttackEffectEvent(
                unit.id,
                action.SkillId,
                targets.map(t => t.id),
                true,
                action
            )
        )
    }
}

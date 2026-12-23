import {DamageMode} from '../../damage/Enums.ts'
import {OnDamageCappedEvent, OnActionEvent, OnBubbleTipsEvent} from '../../event/Events.ts'
import {ImpactBase} from './ImpactBase.ts'
import {TipsType} from '../../tips/TipsType.ts'
import {DamageResult} from '../../damage/DamageResult.ts'
import {Constants} from '../../Constants.ts'
import type {Fighter} from '../../scenario/CombatScenario.ts'

const f = Math.fround

/**
 * 普通攻击
 */
export class Impact_1_Attack extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {unit, context, action, targets, buffs, damageModule, dealDamage, dodge} = this.execution
        const template = this.template
        const first = targets[0]!
        // 伤害由各单位按加入顺序接收. 效果事件本身仍记录选择器的首个目标.
        // 先计算整段伤害, 避免第一个目标的破盾被动改变后续目标本次的防御.
        const pending: {target: Fighter; result: DamageResult}[] = []
        let capped = false
        const hadTarget = first.hp > 0
        for (const target of targets) {
            // 基础伤害等于指定攻击属性乘以配置倍率. 防御倍率按护甲或魔抗递减, 真实伤害忽略防御.
            const scaling = this.attributeOf(unit, template.Param1)
            let rate = f(template.Param2)
            if (template.Param4 > 0) {
                const dx = f(unit.pos.X - target.pos.X),
                    dy = f(unit.pos.Y - target.pos.Y),
                    dz = f(unit.pos.Z - target.pos.Z)
                const distance = f(Math.sqrt(f(f(f(dx * dx) + f(dy * dy)) + f(dz * dz))))
                const bonus = Math.min(template.Param5 > 0 ? template.Param5 : Infinity, f(distance * template.Param4))
                rate = f(rate * f(1 + f(bonus / Constants.MAX_RATE)))
            }
            const base = f(f(scaling * rate) / Constants.MAX_RATE)
            let result = damageModule.calcDamage(
                unit,
                target,
                base,
                template.Param3,
                0,
                DamageMode.Normal,
                action.SkillId
            )
            if (result.missed) {
                dodge(unit, target, action)
                continue
            }
            const ceiling = buffs.damageCeiling(target)
            if (result.damage > ceiling) {
                const original = result.damage
                result = new DamageResult(ceiling, result.critical, result.damageType, false, result.skillType)
                capped = true
                context.combatEventBus.on(new OnDamageCappedEvent(target.id, original, ceiling, action))
            }
            pending.push({target, result})
        }
        if (hadTarget) {
            for (const {target, result} of pending.sort((a, b) => a.target.id - b.target.id)) {
                if (target.hp)
                    dealDamage(unit, target, action, result.damage, template.Param3, 0, DamageMode.Normal, result)
            }
            context.combatEventBus.on(new OnActionEvent(unit.id, action))
            if (capped) context.combatEventBus.on(new OnBubbleTipsEvent(unit.id, TipsType.DamageCeiling, action))
        }
    }
}

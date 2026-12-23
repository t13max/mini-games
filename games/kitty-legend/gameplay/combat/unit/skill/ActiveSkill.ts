import {AttrKey} from '../attr/AttrKey.ts'
import {OnSkillCastEvent, OnSkillInterruptedEvent} from '../../event/Events.ts'
import {SkillBase} from './SkillBase.ts'
import type {Fighter} from '../../scenario/CombatScenario.ts'
import {Constants} from '../../Constants.ts'
import {SkillType} from './SkillType.ts'
import {SkillState} from './SkillState.ts'
import type {SkillInterruptReason} from './SkillInterruptReason.ts'

const f = Math.fround

/**
 * 主动技能. 普攻与大招分别计算冷却, 施法和后摇期间锁定行动.
 */
export class ActiveSkill extends SkillBase {
    private cooldown = 0

    private target?: Fighter

    /**
     * 起手时锁定目标和行动时间.
     */
    override cast(enemy: Fighter) {
        const unit = this.owner
        const context = this.context
        const ultimate = this.template.Type === SkillType.Ultimate
        unit.interrupted = false
        unit.castingUltimate = !!ultimate
        const skill = this.template
        const cast = f(skill.CastTime)
        // 普攻按攻速计算间隔, 大招按技能表计算, 起手后不再随攻速改变.
        const reduction = Math.max(0, Math.min(60, unit.attributes.get(AttrKey.CooldownReduction) ?? 0))
        const attackSpeed = unit.attributes.get(AttrKey.AttackSpeed)!
        const delay = ultimate
            ? f(f(skill.Cooldown) * f(1 - f(reduction / Constants.MAX_RATE)))
            : attackSpeed <= 0
              ? f(skill.Cooldown)
              : Math.max(0, f(f(1 / attackSpeed) - cast))
        const recovery = Math.max(0, f(skill.RecoveryTime))
        unit.recovery = ultimate ? recovery : Math.min(recovery, delay)
        this.cooldown = f(delay - unit.recovery) <= 0.00001 ? 0 : f(delay - unit.recovery)
        this.state = SkillState.Casting
        this.target = enemy
        unit.castPosition = enemy.pos
        this.timer = cast
        unit.actionId = context.action.nextId()
        context.combatEventBus.on(
            new OnSkillCastEvent(
                unit.actionId,
                unit.id,
                enemy.id,
                skill.Id,
                unit.pos,
                enemy.pos,
                cast,
                f(f(cast + unit.recovery) + this.cooldown),
                skill.AnimationType,
                skill.AnimationVariant
            )
        )
        if (ultimate) {
            context.roster.attrs(unit.id).consumeEnergy(Constants.MAX_ENERGY, {ActionId: 0, SkillId: 0}, false)
            context.handlers.energyDepleted(unit)
        }
    }

    /**
     * 前摇中重新选敌不改变本次施法的原始目标.
     */
    override tick(deltaTime: number) {
        if (this.state === SkillState.Cooldown) return super.tick(deltaTime)
        if (this.state === SkillState.Ready) return
        this.timer = f(this.timer - deltaTime)
        if (this.timer > 0) return
        if (this.state === SkillState.Casting) {
            this.context.handlers.executeSkill(this.owner, this.target!, this.owner.actionId)
            this.target = undefined
            this.state = SkillState.Recovery
            this.timer = this.owner.recovery
            if (this.timer > 0) return
        }
        this.timer = Math.max(0, f(this.cooldown + this.timer))
        this.state = this.timer > 0 ? SkillState.Cooldown : SkillState.Ready
    }

    /**
     * 控制只上报一次. 前摇中断后清除施法, 后摇中断仍继续计算冷却.
     */
    override interrupt(reason: SkillInterruptReason) {
        if (this.owner.interrupted) return
        this.owner.interrupted = true
        this.context.combatEventBus.on(
            new OnSkillInterruptedEvent(this.owner.actionId, this.owner.id, this.template.Id, reason, this.state)
        )
        if (this.state === SkillState.Casting) {
            this.state = SkillState.Ready
            this.target = undefined
        }
    }
}

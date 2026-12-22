import {UnitModuleBase} from '../UnitModuleBase.ts'
import {AttrKey} from '../attr/AttrKey.ts'
import {BuffAffectType} from '../buff/BuffAffectType.ts'
import {Constants} from '../../Constants.ts'
import {TipsType} from '../../tips/TipsType.ts'
import {
    OnBubbleTipsEvent,
    OnDeathPreventedEvent,
    OnReadyToAddHpEvent,
    OnHealEvent,
    OnDamageEvent
} from '../../event/Events.ts'

const f = Math.fround

/**
 * 生命周期模块. 处理自然恢复, 治疗和致命伤害的免死结算.
 */
export class LifecycleModule extends UnitModuleBase {
    private recoverTimer = 0

    private readonly subscriptions: (() => void)[] = []

    /**
     * 注册生命变化事件.
     */
    override initialize() {
        const bus = this.context.combatEventBus
        this.subscriptions.push(
            bus.register(OnReadyToAddHpEvent, event => this.onReadyToAddHpEvent(event)),
            bus.register(OnDamageEvent, event => this.onDamageEvent(event), -2)
        )
    }

    /**
     * 解除生命变化监听.
     */
    override destroy() {
        for (const off of this.subscriptions.splice(0)) off()
    }

    /**
     * 推进生命周期.
     */
    override tick(deltaTime: number) {
        const unit = this.owner
        if (!unit.hp) return
        this.recoverTimer = f(this.recoverTimer + deltaTime)
        if (this.recoverTimer <= Constants.RECOVER_INTERNAL) return
        this.recoverTimer = 0
        if (unit.hp >= unit.maxHp) return

        // 触发一次回血.
        const percent = f(f(unit.maxHp * unit.attributes.get(AttrKey.HpPercentRegen)!) / Constants.MAX_RATE)
        const value = Math.min(f(unit.maxHp - unit.hp), f(unit.attributes.get(AttrKey.HpRegen)! + percent))
        if (value > 0.001)
            this.context.combatEventBus.on(new OnReadyToAddHpEvent(unit.id, unit.id, value, {ActionId: 0, SkillId: 0}))
    }

    /**
     * 处理受到伤害后的存活判定.
     */
    onDamageEvent(event: OnDamageEvent) {
        const unit = this.owner
        if (
            event.targetId !== unit.id ||
            unit.hp > 0.001 ||
            event.execution ||
            !this.context.handlers.preventDeath(unit)
        )
            return
        const old = unit.hp
        unit.hp = 1
        this.context.handlers.attribute(unit, event.action, AttrKey.Hp, old, unit.hp, false)
        this.context.combatEventBus.on(new OnDeathPreventedEvent(unit.id, event.action))
        this.context.combatEventBus.on(new OnBubbleTipsEvent(unit.id, TipsType.Immortal, event.action))
    }

    /**
     * 处理即将增加的生命值.
     */
    onReadyToAddHpEvent(event: OnReadyToAddHpEvent) {
        const unit = this.owner
        if (unit.id !== event.targetId || !unit.hp || event.value <= 0.001) return
        const bus = this.context.combatEventBus
        if (this.context.handlers.checkBuffAffect(unit, BuffAffectType.CannotCure)) {
            bus.on(new OnBubbleTipsEvent(unit.id, TipsType.CannotCure, event.action))
            return
        }
        const generator = this.context.roster.getUnit(event.generatorId)?.data
        const bonus = generator?.attributes.get(AttrKey.HealBonus) ?? 0
        const taken = unit.attributes.get(AttrKey.HealTaken)!
        const amount = f(f(event.value * f(1 + f(bonus / Constants.MAX_RATE))) * f(1 + f(taken / Constants.MAX_RATE)))
        const old = unit.hp
        unit.hp = Math.min(unit.maxHp, f(old + amount))
        const actual = f(unit.hp - old)
        this.context.handlers.attribute(unit, event.action, AttrKey.Hp, old, unit.hp)
        if (amount > 0.001)
            bus.on(new OnHealEvent(event.generatorId, unit.id, actual, Math.max(0, f(amount - actual)), event.action))
    }
}

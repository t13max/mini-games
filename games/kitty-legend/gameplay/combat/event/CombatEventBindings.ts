import {
    OnDamageCappedEvent,
    OnBuffBreakupEvent,
    OnDeathProtectionConsumedEvent,
    OnHealEvent,
    OnReadyToSubHpEvent,
    OnAttackEffectEvent,
    OnShieldBreakEvent,
    OnExecuteSuccessEvent,
    OnForceDeadEvent,
    OnDodgeEvent,
    OnDamageEvent,
    OnUnitDeadEvent
} from './Events.ts'
import {DeathRelation} from '../unit/buff/condition/ConditionEvent.ts'
import {CombatRelationType} from '../rule/CombatRuleTypes.ts'
import {Event_27_OutOfCombatInterval} from '../unit/buff/condition/Event_27_OutOfCombatInterval.ts'
import {ConditionType} from '../unit/buff/condition/ConditionType.ts'
import {UnitState} from '../unit/ai/UnitState.ts'
import {DamageResult} from '../damage/DamageResult.ts'
import {BuffService} from '../unit/buff/BuffService.ts'
import {type Fighter} from '../scenario/CombatScenario.ts'
import type {CombatContext} from '../CombatContext.ts'
import type {CombatTriggerHandler} from './CombatTriggerDispatcher.ts'
const f = Math.fround

/**
 * 绑定战斗模块之间的事件. 每场战斗仅注册一次, 结束后由上下文统一释放.
 */
export function registerCombatEvents(
    context: CombatContext,
    trigger: CombatTriggerHandler,
    applyDamage: (event: OnReadyToSubHpEvent, target: Fighter, result: DamageResult) => void,
    buffs: BuffService
) {
    const {units, rules, report} = context
    const byId = context.roster.byId
    const bus = context.combatEventBus
    bus.register(OnForceDeadEvent, event => {
        for (const id of event.deadList) {
            const summon = byId.get(id)!
            summon.hp = 0
            context.roster.stateMachine(summon.id).enterNewState(UnitState.Dead)
            context.combatEventBus.on(new OnUnitDeadEvent(0, summon.id, {ActionId: 0, SkillId: 0}))
            for (const owner of units) {
                if (owner.hp && rules.getRelation(owner.faction, summon.faction) === CombatRelationType.Enemy)
                    trigger(
                        owner,
                        {type: ConditionType.UnitDead, relation: DeathRelation.Enemy},
                        owner,
                        {ActionId: 0, SkillId: 0},
                        1
                    )
            }
        }
    })
    bus.register(OnReadyToSubHpEvent, event => {
        for (const [id, result] of event.damageMap) applyDamage(event, byId.get(id)!, result)
    })
    bus.register(OnAttackEffectEvent, event => {
        const unit = byId.get(event.generatorId)!
        for (const id of event.targetIds) trigger(unit, {type: ConditionType.AttackEffect}, byId.get(id)!, event.action)
    })
    bus.register(OnShieldBreakEvent, event => {
        const target = byId.get(event.targetId)!
        trigger(target, {type: ConditionType.ShieldBreak}, target, event.action)
    })
    bus.register(OnDamageCappedEvent, event => {
        const target = byId.get(event.targetId)!
        trigger(
            target,
            {type: ConditionType.DamageCapped},
            target,
            event.action,
            f(event.originalDamage - event.cappedDamage)
        )
    })
    bus.register(OnBuffBreakupEvent, event => {
        const target = byId.get(event.targetId)!
        trigger(target, {type: ConditionType.BuffBreak}, target, event.action)
    })
    bus.register(OnExecuteSuccessEvent, event => {
        trigger(
            byId.get(event.generatorId)!,
            {type: ConditionType.ExecuteSuccess},
            byId.get(event.targetId)!,
            event.action
        )
    })
    bus.register(OnDodgeEvent, event =>
        trigger(byId.get(event.targetId)!, {type: ConditionType.Dodge}, byId.get(event.generatorId)!, event.action)
    )
    bus.register(OnDeathProtectionConsumedEvent, event => {
        const unit = byId.get(event.targetId)!
        trigger(unit, {type: ConditionType.DeathProtectionConsumed}, unit, event.action)
    })
    bus.register(OnHealEvent, event => {
        const target = byId.get(event.targetId)!
        const unit = byId.get(event.generatorId)!
        trigger(
            target,
            {type: ConditionType.Heal, dealt: false},
            target,
            event.action,
            event.value,
            false,
            event.overflow,
            unit.id
        )
        trigger(unit, {type: ConditionType.Heal, dealt: true}, target, event.action, event.value, false, event.overflow)
        buffs.overheal(target, event.overflow)
    })
    // 依单位初始化顺序分派伤害. 回能和保命介于被动效果和战斗中附加的效果之间.
    function dispatchDamage(event: OnDamageEvent, beforeEnergy: boolean) {
        const unit = byId.get(event.generatorId)!
        const enemy = byId.get(event.targetId)!
        const damageEvent = {damageSource: event.damageSource, skillType: event.skillType, damageType: event.damageType}
        if (unit.id < enemy.id === beforeEnergy) {
            if (event.critical) trigger(unit, {type: ConditionType.Critical}, unit, event.action)
            trigger(unit, {type: ConditionType.DealDamage, ...damageEvent}, enemy, event.action, event.value)
        }
        if (beforeEnergy)
            for (const {condition} of enemy.listeners) {
                if (condition instanceof Event_27_OutOfCombatInterval) condition.handleDamage(report.time)
            }
        trigger(
            enemy,
            {type: ConditionType.BeDamage, ...damageEvent},
            enemy,
            event.action,
            event.value,
            beforeEnergy,
            0,
            unit.id
        )
    }
    bus.register(OnDamageEvent, event => dispatchDamage(event, true))
    bus.register(OnDamageEvent, event => dispatchDamage(event, false), -3)
}

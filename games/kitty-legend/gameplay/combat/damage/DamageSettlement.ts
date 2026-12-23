import {
    OnReadyToSubHpEvent,
    OnShieldBreakEvent,
    OnExecuteSuccessEvent,
    OnBubbleTipsEvent,
    OnDodgeEvent,
    OnDamageEvent,
    OnUnitDeadEvent,
    OnReadyToAddHpEvent,
    type CombatAction
} from '../event/Events.ts'
import {BuffAffectType} from '../unit/buff/BuffAffectType.ts'
import {DeathRelation} from '../unit/buff/condition/ConditionEvent.ts'
import {CombatRelationType} from '../rule/CombatRuleTypes.ts'
import {BuffEffect_56_CommonLifeStealBoost} from '../unit/buff/effect/BuffEffect_56_CommonLifeStealBoost.ts'
import {ConditionType} from '../unit/buff/condition/ConditionType.ts'
import {UnitState} from '../unit/ai/UnitState.ts'
import {AttrKey} from '../unit/attr/AttrKey.ts'
import {TipsType} from '../tips/TipsType.ts'
import {DamageModule} from './DamageModule.ts'
import {DamageResult} from './DamageResult.ts'
import {DamageMode, DamageSource, DamageType, DotType} from './Enums.ts'
import {BuffService} from '../unit/buff/BuffService.ts'
import {type Fighter} from '../scenario/CombatScenario.ts'
import type {CombatContext} from '../CombatContext.ts'
import type {CombatTriggerHandler} from '../event/CombatTriggerDispatcher.ts'
const f = Math.fround

/**
 * 结算伤害分摊, 护盾, 吸血和死亡. 共享伤害通过同一个事件总线递归结算.
 */
export function createDamageSettlement(
    context: CombatContext,
    damageModule: DamageModule,
    buffs: BuffService,
    trigger: CombatTriggerHandler
) {
    const {units, rules, combatEventBus: bus} = context
    const byId = context.roster.byId
    function heal(unit: Fighter, target: Fighter, action: CombatAction, amount: number) {
        context.combatEventBus.on(new OnReadyToAddHpEvent(unit.id, target.id, amount, action))
    }

    function dodge(unit: Fighter, target: Fighter, action: CombatAction) {
        context.combatEventBus.on(new OnDodgeEvent(unit.id, target.id, action))
    }

    function dealDamage(
        unit: Fighter,
        enemy: Fighter,
        action: CombatAction,
        base: number,
        damageType: number,
        dotType: number,
        mode: DamageMode = DamageMode.Normal,
        result = damageModule.calcDamage(unit, enemy, base, damageType, dotType, mode, action.SkillId)
    ) {
        if (result.missed) {
            dodge(unit, enemy, action)
            return
        }
        const source =
            mode === DamageMode.Initial
                ? DamageSource.InitialHpDamage
                : mode === DamageMode.Reflect
                  ? DamageSource.CounterWound
                  : mode === DamageMode.Shared
                    ? DamageSource.Shared
                    : mode === DamageMode.Ignite
                      ? DamageSource.Ignite
                      : dotType
                        ? DamageSource.Dot
                        : DamageSource.Attack
        context.combatEventBus.on(
            new OnReadyToSubHpEvent(
                unit.id,
                new Map([[enemy.id, result]]),
                source,
                dotType,
                dotType === DotType.Poison || mode === DamageMode.Initial,
                mode,
                action
            )
        )
    }

    function applyDamage(event: OnReadyToSubHpEvent, enemy: Fighter, result: DamageResult) {
        const {generatorId, action, mode, damageSource: source, dotType} = event
        const unit = byId.get(generatorId)!
        const damageType = result.damageType
        const {critical: Critical} = result
        let damage = result.damage
        if (result.execution) damage = enemy.hp
        else {
            if (buffs.checkBuffAffect(enemy, BuffAffectType.IgnoreAllDamage)) {
                context.combatEventBus.on(new OnBubbleTipsEvent(enemy.id, TipsType.IgnoreAllDamage, action))
                return
            }
            if (mode !== DamageMode.Shared) {
                damage = buffs.shareDamage(enemy, result, action, (owner, amount) => {
                    dealDamage(
                        enemy,
                        owner,
                        action,
                        amount,
                        damageType,
                        0,
                        DamageMode.Shared,
                        new DamageResult(amount, Critical, damageType)
                    )
                })
            }
            if (damage <= 0) return
            if (!event.ignoreShield)
                damage = buffs.absorb(enemy, result, action, () => bus.on(new OnShieldBreakEvent(enemy.id, action)))
        }
        const old = enemy.hp
        context.roster.attrs(enemy.id).subHp(damage, action)
        unit.damaged.add(enemy.id)
        // 按单位初始化顺序分发受伤事件. 自身被动早于能量模块注册, 后挂载的种子晚于能量模块.
        const attack =
            !dotType && (mode === DamageMode.Normal || mode === DamageMode.Flat || mode === DamageMode.Execution)
        const actualDamage = f(old - enemy.hp)
        context.combatEventBus.on(
            new OnDamageEvent(
                unit.id,
                enemy.id,
                action,
                source,
                damageType,
                dotType,
                actualDamage,
                Critical,
                mode === DamageMode.Execution,
                result.skillType
            )
        )
        // 吸血按实际生命损失计算, 持续伤害不触发.
        let steal = unit.attributes.get(AttrKey.AllLifeSteal)!
        if (damageType !== DamageType.True)
            steal = f(
                steal +
                    unit.attributes.get(
                        damageType === DamageType.Magic ? AttrKey.MagicLifeSteal : AttrKey.PhysicalLifeSteal
                    )!
            )
        for (const {runtime} of unit.equipment) {
            if (runtime instanceof BuffEffect_56_CommonLifeStealBoost) steal = f(steal * runtime.getMultiplier())
        }
        if (attack && steal > 0 && unit.hp) heal(unit, unit, action, f(f(actualDamage * steal) / 100))
        // 普攻回调内的处决先结算一次阵亡, 外层生命模块返回时仍发布本次阵亡事件.
        if (!enemy.hp && (enemy.state !== UnitState.Dead || actualDamage > 0)) {
            context.roster.stateMachine(enemy.id).enterNewState(UnitState.Dead, action)
            context.combatEventBus.on(new OnUnitDeadEvent(unit.id, enemy.id, action))
            // 阵亡事件按被动注册顺序通知击杀者, 死者和其他存活单位.
            for (const owner of units) {
                if (owner.damaged.delete(enemy.id) && owner !== unit && owner.hp)
                    trigger(owner, {type: ConditionType.KillAssist, isKill: false}, owner, action, 2)
                if (owner === unit && unit.hp) {
                    trigger(unit, {type: ConditionType.KillAssist, isKill: true}, unit, action, 1)
                    trigger(unit, {type: ConditionType.UnitDead, relation: DeathRelation.Kill}, enemy, action, 1)
                }
                if (owner === enemy && unit.hp)
                    trigger(
                        enemy,
                        {type: ConditionType.UnitDead, relation: DeathRelation.Self},
                        unit,
                        action,
                        0,
                        false,
                        0,
                        unit.id
                    )
                trigger(
                    owner,
                    {type: ConditionType.UnitDead, relation: DeathRelation.Any},
                    enemy,
                    action,
                    1,
                    false,
                    0,
                    unit.id
                )
                if (rules.getRelation(owner.faction, enemy.faction) === CombatRelationType.Enemy)
                    trigger(
                        owner,
                        {type: ConditionType.UnitDead, relation: DeathRelation.Enemy},
                        owner,
                        action,
                        1,
                        false,
                        0,
                        unit.id
                    )
            }
            if (mode === DamageMode.Execution) bus.on(new OnExecuteSuccessEvent(unit.id, enemy.id, action))
        }
    }

    return {heal, dodge, dealDamage, applyDamage}
}

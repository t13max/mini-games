import {type CombatAction} from './Events.ts'
import {type ConditionEvent} from '../unit/buff/condition/ConditionEvent.ts'
import {Event_19_HpRate} from '../unit/buff/condition/Event_19_HpRate.ts'
import {ConditionType} from '../unit/buff/condition/ConditionType.ts'
import {SkillType} from '../unit/skill/SkillType.ts'
import {AttrKey} from '../unit/attr/AttrKey.ts'
import {TriggerContext} from '../context/CombatTriggerContext.ts'
import {type Fighter} from '../scenario/CombatScenario.ts'
import type {CombatContext} from '../CombatContext.ts'
const f = Math.fround

/**
 * 绑定本场战斗的条件监听, 并在生命和属性变化时通知被动技能.
 */
export function createCombatTriggers(context: CombatContext) {
    // 只向所属单位派发事件. 监听器在回调中可以增加或卸载效果, 新增监听器从下一次事件开始生效.
    function triggerMetadata(unit: Fighter, event: ConditionEvent): Partial<TriggerContext> {
        switch (event.type) {
            case ConditionType.BeDamage:
            case ConditionType.DealDamage:
                return {damageSource: event.damageSource, skillType: event.skillType, damageType: event.damageType}
            case ConditionType.ActionEnd:
                return {skillType: event.skillType, count: context.roster.skills(unit.id).getCommonAttackCount()}
            case ConditionType.AttackEffect:
                return {skillType: SkillType.Common}
            default:
                return {}
        }
    }

    function trigger(
        unit: Fighter,
        event: ConditionEvent,
        target: Fighter,
        action: CombatAction,
        value = 0,
        equipmentFirst = false,
        secondaryValue = 0,
        generatorId = unit.id
    ) {
        if (!equipmentFirst) context.roster.buffs(unit.id).dispatch(event, action)
        for (const listener of unit.listeners.slice()) {
            if (event.type === ConditionType.BeDamage && listener.beforeEnergy !== equipmentFirst) continue
            if (!listener.condition.matches(event)) continue
            // 装备早于回能模块注册, 角色被动晚于回能模块注册.
            if (
                event.type === ConditionType.ActionEnd &&
                event.skillType === SkillType.Common &&
                listener.equipment !== equipmentFirst
            )
                continue
            listener.handleTrigger(
                target,
                event.type === ConditionType.CombatStarted ? {ActionId: 0, SkillId: 0} : action,
                value,
                secondaryValue,
                generatorId,
                triggerMetadata(unit, event)
            )
        }
    }

    function attributeChanged(
        unit: Fighter,
        action: CombatAction,
        attrKey: AttrKey,
        oldValue: number,
        newValue: number
    ) {
        trigger(
            unit,
            {type: ConditionType.Attribute, attrKey, oldValue, newValue},
            unit,
            action,
            Math.abs(f(newValue - oldValue))
        )
    }

    // 原版 Event_19_HpRate 同时监听当前生命与生命上限变化.
    function checkHpRate(unit: Fighter, action: CombatAction) {
        for (const listener of unit.listeners) {
            const condition = listener.condition
            if (condition instanceof Event_19_HpRate) {
                condition.handleAttributeUpdate(value => listener.handleTrigger(unit, action, value))
            }
        }
    }

    return {trigger, attributeChanged, checkHpRate}
}

/**
 * 由本场战斗的模块共享同一套条件派发顺序.
 */
export type CombatTriggerHandler = ReturnType<typeof createCombatTriggers>['trigger']

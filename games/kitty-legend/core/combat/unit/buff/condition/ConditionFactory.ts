import {Constants} from '../../../../defines/Constants.ts'
import {Event_0_Direct} from './Event_0_Direct.ts'
import {Event_10_ActionEnd} from './Event_10_ActionEnd.ts'
import {Event_11_Attribute} from './Event_11_Attribute.ts'
import {Event_12_Critical} from './Event_12_Critical.ts'
import {Event_13_BeDamage} from './Event_13_BeDamage.ts'
import {Event_14_UnitDead} from './Event_14_UnitDead.ts'
import {Event_15_BuffBreak} from './Event_15_BuffBreak.ts'
import {Event_16_DealDamage} from './Event_16_DealDamage.ts'
import {Event_17_ShieldBreak} from './Event_17_ShieldBreak.ts'
import {Event_20_Dodge} from './Event_20_Dodge.ts'
import {Event_21_Heal} from './Event_21_Heal.ts'
import {Event_22_ExecuteSuccess} from './Event_22_ExecuteSuccess.ts'
import {Event_23_StackChanged} from './Event_23_StackChanged.ts'
import {Event_24_CombatStarted} from './Event_24_CombatStarted.ts'
import {Event_25_DeathProtectionConsumed} from './Event_25_DeathProtectionConsumed.ts'
import {Event_26_Respawned} from './Event_26_Respawned.ts'
import {Event_28_KillAssist} from './Event_28_KillAssist.ts'
import {Event_29_DamageCapped} from './Event_29_DamageCapped.ts'
import {Event_30_AttackEffect} from './Event_30_AttackEffect.ts'
import {OngoingCondition} from './OngoingCondition.ts'
import {Ongoing_1_Time} from './Ongoing_1_Time.ts'
import {Ongoing_2_Value} from './Ongoing_2_Value.ts'
import {Ongoing_3_Count} from './Ongoing_3_Count.ts'
import {Ongoing_4_BuffEffect} from './Ongoing_4_BuffEffect.ts'
import {Ongoing_5_HpRate} from './Ongoing_5_HpRate.ts'
import {ConditionType} from './ConditionType.ts'
import {EventCondition} from './EventCondition.ts'
import {Event_18_Interval} from './Event_18_Interval.ts'
import {Event_19_HpRate, type Health} from './Event_19_HpRate.ts'
import {Event_27_OutOfCombatInterval} from './Event_27_OutOfCombatInterval.ts'

/**
 * 根据配置创建独立条件的工厂.
 */
export type ConditionCreator = (
    owner: Health,
    key: string,
    currentTime: number,
    hasEffect?: (id: number) => boolean
) => EventCondition | OngoingCondition
/**
 * 当前战斗可用的条件注册表.
 */
export type ConditionRegistry = ReadonlyMap<string, ConditionCreator>

/**
 * 根据配置创建 Buff 事件条件.
 */
export class ConditionFactory {
    /**
     * 根据分号分隔的配置批量创建条件.
     */
    static createConditionList(
        owner: Health,
        text: string,
        currentTime: number,
        hasEffect?: (id: number) => boolean,
        conditions?: ConditionRegistry
    ) {
        return text
            .split(Constants.SEMICOLON)
            .map(item => item.trim())
            .filter(Boolean)
            .map(item => this.createCondition(owner, item, currentTime, hasEffect, conditions))
    }

    /**
     * 事件监听器仅接受事件条件, 避免把持续条件注册为不会触发的监听器.
     */
    static createEventCondition(owner: Health, key: string, currentTime: number, conditions?: ConditionRegistry) {
        const condition = this.createCondition(owner, key, currentTime, undefined, conditions)
        if (!(condition instanceof EventCondition)) throw Error('事件监听器需要事件条件 ' + key)
        return condition
    }

    /**
     * 根据 Id*Param 格式创建单个条件.
     */
    static createCondition(
        owner: Health,
        key: string,
        currentTime: number,
        hasEffect?: (id: number) => boolean,
        conditions?: ConditionRegistry
    ): EventCondition | OngoingCondition {
        const [id, param, ...rest] = key.split(Constants.ASTERISK)
        const custom = conditions?.get((id?.includes(Constants.COLON) ? id : 'game:' + id).toLowerCase())
        if (custom) return custom(owner, key, currentTime, hasEffect)
        const type = Number(id)
        if (!id?.trim() || rest.length || !Number.isInteger(type) || !Object.hasOwn(ConditionType, type))
            throw Error('不存在对应的 Buff 条件类型 ' + key)
        const args = param?.split(Constants.COMMA).map(v => (v.trim() ? Number(v) : NaN)) ?? []
        if (type >= ConditionType.Time && type <= ConditionType.HpRateState) {
            const maxArgs = type >= ConditionType.BuffEffect ? 2 : 1
            if (
                !args.length ||
                args.length > maxArgs ||
                !args.every(Number.isFinite) ||
                (args.length === 2 && !Number.isSafeInteger(args[1]))
            ) {
                throw Error('持续条件参数无效 ' + key)
            }
        }
        switch (type) {
            case ConditionType.Time:
                return new Ongoing_1_Time(owner.id, Math.fround(args[0]!))
            case ConditionType.Value:
                return new Ongoing_2_Value(owner.id, Math.fround(args[0]!))
            case ConditionType.Count:
                if (!Number.isSafeInteger(args[0])) throw Error('次数必须为整数')
                return new Ongoing_3_Count(owner.id, args[0]!)
            case ConditionType.BuffEffect:
                if (!hasEffect || !Number.isSafeInteger(args[0]))
                    throw Error('效果条件需要有效的模板编号和单位效果查询')
                return new Ongoing_4_BuffEffect(owner.id, args[0]!, args[1] !== 0, hasEffect)
            case ConditionType.HpRateState:
                return new Ongoing_5_HpRate(owner, Math.fround(args[0]!), args[1] !== 0)
            case ConditionType.Interval:
                if (args.length !== 1) throw Error('固定间隔必须指定一个参数')
                return new Event_18_Interval(owner.id, key, args[0]!)
            case ConditionType.HpRate:
                if (args.length !== 1) throw Error('生命比例条件必须指定阈值')
                return new Event_19_HpRate(owner, key, Math.fround(args[0]!))
            case ConditionType.OutOfCombatInterval:
                if (args.length !== 2) throw Error('脱战周期条件参数必须为 Delay,Interval')
                return new Event_27_OutOfCombatInterval(owner.id, key, args[0]!, args[1]!, currentTime)
            case ConditionType.Direct:
                return new Event_0_Direct(owner.id, key)
            case ConditionType.ActionEnd:
                return new Event_10_ActionEnd(owner.id, key, args)
            case ConditionType.Attribute:
                return new Event_11_Attribute(owner.id, key, args)
            case ConditionType.Critical:
                return new Event_12_Critical(owner.id, key)
            case ConditionType.BeDamage:
                return new Event_13_BeDamage(owner.id, key, args)
            case ConditionType.UnitDead:
                return new Event_14_UnitDead(owner.id, key, args)
            case ConditionType.BuffBreak:
                return new Event_15_BuffBreak(owner.id, key)
            case ConditionType.DealDamage:
                return new Event_16_DealDamage(owner.id, key, args)
            case ConditionType.ShieldBreak:
                return new Event_17_ShieldBreak(owner.id, key)
            case ConditionType.Dodge:
                return new Event_20_Dodge(owner.id, key)
            case ConditionType.Heal:
                return new Event_21_Heal(owner.id, key, args)
            case ConditionType.ExecuteSuccess:
                return new Event_22_ExecuteSuccess(owner.id, key)
            case ConditionType.StackChanged:
                return new Event_23_StackChanged(owner.id, key, args)
            case ConditionType.CombatStarted:
                return new Event_24_CombatStarted(owner.id, key)
            case ConditionType.DeathProtectionConsumed:
                return new Event_25_DeathProtectionConsumed(owner.id, key)
            case ConditionType.Respawned:
                return new Event_26_Respawned(owner.id, key)
            case ConditionType.KillAssist:
                return new Event_28_KillAssist(owner.id, key, args)
            case ConditionType.DamageCapped:
                return new Event_29_DamageCapped(owner.id, key)
            case ConditionType.AttackEffect:
                return new Event_30_AttackEffect(owner.id, key)
            default:
                throw Error('未注册的条件 ' + key)
        }
    }
}

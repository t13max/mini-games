import type {SkillType} from '../../skill/SkillType.ts'
import type {DamageSource, DamageType} from '../../../damage/Enums.ts'
import type {AttrKey} from '../../attr/AttrKey.ts'
import {ConditionType} from './ConditionType.ts'

/**
 * 按所属单位分发的事件参数. 伤害和属性条件使用本次结算值, 避免从触发后的战斗状态反推.
 */
export type ConditionEvent =
    | {type: ConditionType.ActionEnd; skillType: SkillType}
    | {type: ConditionType.Attribute; attrKey: AttrKey; oldValue: number; newValue: number}
    | {
          type: ConditionType.BeDamage | ConditionType.DealDamage
          damageSource: DamageSource
          skillType: SkillType
          damageType: DamageType
      }
    | {type: ConditionType.UnitDead; relation: DeathRelation}
    | {type: ConditionType.Heal; dealt: boolean}
    | {type: ConditionType.StackChanged; effectTemplateId: number; isConsumed: boolean}
    | {type: ConditionType.KillAssist; isKill: boolean}
    | {
          type:
              | ConditionType.Direct
              | ConditionType.Critical
              | ConditionType.BuffBreak
              | ConditionType.ShieldBreak
              | ConditionType.Dodge
              | ConditionType.ExecuteSuccess
              | ConditionType.CombatStarted
              | ConditionType.DeathProtectionConsumed
              | ConditionType.Respawned
              | ConditionType.DamageCapped
              | ConditionType.AttackEffect
              | ConditionType.Interval
              | ConditionType.HpRate
              | ConditionType.OutOfCombatInterval
      }

/**
 * 阵亡事件与监听单位的关系.
 */
export enum DeathRelation {
    /**
     * 自身死亡.
     */
    Self = 0,

    /**
     * 击杀目标.
     */
    Kill = 1,

    /**
     * 任意单位死亡.
     */
    Any = 2,

    /**
     * 敌方死亡.
     */
    Enemy = 3,

    /**
     * 自己召唤的单位阵亡.
     */
    Summon = 4
}

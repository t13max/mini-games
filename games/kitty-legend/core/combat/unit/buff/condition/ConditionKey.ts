import {ConditionType} from './ConditionType.ts'
import {SkillType} from '../../skill/SkillType.ts'
import {DamageSource, DamageType} from '../../../damage/Enums.ts'
import {AttrKey} from '../../attr/AttrKey.ts'
import {ConditionCompare} from './ConditionCompare.ts'

/**
 * 将被动触发条件编码为原版表格使用的 Id*Param 字符串.
 */
export function conditionKey(type: ConditionType, ...params: number[]) {
    return params.length ? type + '*' + params.join(',') : String(type)
}

/**
 * 常用事件和参数组合. 保留表格中的事件编号, 在逻辑侧按名称选择.
 */
export const ConditionKey = {
    commonEnd: conditionKey(ConditionType.ActionEnd, SkillType.Common),
    ultimateEnd: conditionKey(ConditionType.ActionEnd, SkillType.Ultimate),
    energySpent: conditionKey(ConditionType.Attribute, AttrKey.Energy, ConditionCompare.Greater, -1, -1),
    energyEmpty: conditionKey(ConditionType.Attribute, AttrKey.Energy, ConditionCompare.Equal, 0, -1),
    received: conditionKey(ConditionType.BeDamage),
    receivedCommon: conditionKey(ConditionType.BeDamage, DamageSource.Attack, SkillType.Common),
    receivedPhysicalCommon: conditionKey(
        ConditionType.BeDamage,
        DamageSource.Attack,
        SkillType.Common,
        DamageType.Physical
    ),
    selfDead: conditionKey(ConditionType.UnitDead, 0),
    kill: conditionKey(ConditionType.UnitDead, 1),
    enemyDead: conditionKey(ConditionType.UnitDead, 3),
    attackDamage: conditionKey(ConditionType.DealDamage, DamageSource.Attack),
    commonDamage: conditionKey(ConditionType.DealDamage, DamageSource.Attack, SkillType.Common),
    ultimateDamage: conditionKey(ConditionType.DealDamage, DamageSource.Attack, SkillType.Ultimate),
    shieldBreak: conditionKey(ConditionType.ShieldBreak),
    dodge: conditionKey(ConditionType.Dodge),
    heal: conditionKey(ConditionType.Heal, 1),
    executeSuccess: conditionKey(ConditionType.ExecuteSuccess),
    stackChanged: ConditionType.StackChanged + '*',
    combatStarted: conditionKey(ConditionType.CombatStarted),
    deathProtectionConsumed: conditionKey(ConditionType.DeathProtectionConsumed),
    killCredit: conditionKey(ConditionType.KillAssist, 1),
    assist: conditionKey(ConditionType.KillAssist, 2),
    damageCapped: conditionKey(ConditionType.DamageCapped),
    attackEffect: conditionKey(ConditionType.AttackEffect)
} as const

/**
 * 判断是否为生命比例阈值条件, 数值由条件工厂解析.
 */
export function isHpRateCondition(key: string) {
    return key.startsWith(ConditionType.HpRate + '*')
}

/**
 * 由事件条件实例独立维护计时或阈值的配置.
 */
export function isStatefulCondition(key: string) {
    return (
        isHpRateCondition(key) ||
        key.startsWith(ConditionType.Interval + '*') ||
        key.startsWith(ConditionType.OutOfCombatInterval + '*')
    )
}

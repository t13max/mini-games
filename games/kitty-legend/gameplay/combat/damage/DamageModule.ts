import {BuffEffect_42_LowHpDamageBoost} from '../unit/buff/effect/BuffEffect_42_LowHpDamageBoost.ts'
import {BuffEffect_48_CriticalDamageReduction} from '../unit/buff/effect/BuffEffect_48_CriticalDamageReduction.ts'
import {BuffEffect_50_SkillBlock} from '../unit/buff/effect/BuffEffect_50_SkillBlock.ts'
import {BuffEffect_57_CommonDamageReduction} from '../unit/buff/effect/BuffEffect_57_CommonDamageReduction.ts'
import {BuffEffect_58_SkillDamageReduction} from '../unit/buff/effect/BuffEffect_58_SkillDamageReduction.ts'
import {CombatModuleBase} from '../CombatModuleBase.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'
import {AttrKey} from '../unit/attr/AttrKey.ts'
import {SkillType} from '../unit/skill/SkillType.ts'
import {DamageResult} from './DamageResult.ts'
import {DamageType, DotType} from './Enums.ts'

const f = Math.fround
const armorConstant = 300
const maxDodgeRate = 75

/**
 * 区分伤害结算路径和护盾处理方式.
 */
export type DamageMode = 'normal' | 'execution' | 'ignite' | 'flat' | 'shared' | 'initial' | 'reflect'

/**
 * 计算战斗伤害, 统一处理闪避, 暴击, 防御与双方的伤害修正.
 */
export class DamageModule extends CombatModuleBase {

    constructor(private readonly hasCriticalEffect: (unit: Fighter, must: boolean) => boolean) {
        super()
    }

    /**
     * 伤害按事件同步结算, 无需逐帧更新.
     */
    override tick() {}

    /**
     * 伤害结果由调用方持有.
     */
    override destroy() {}

    /**
     * 按攻击属性和配置倍率计算单次伤害.
     */
    calcDamage(
        unit: Fighter,
        enemy: Fighter,
        base: number,
        damageType: DamageType,
        dotType: DotType,
        mode: DamageMode,
        skillId: number
    ) {
        const skillType = dotType || mode === 'reflect' ? SkillType.Common : this.resolveSkillType(skillId)
        if (mode === 'execution') return new DamageResult(enemy.hp, false, DamageType.True, false, skillType, true)
        if (mode === 'ignite' || mode === 'shared' || dotType === DotType.Poison) {
            return new DamageResult(base, false, damageType, false, skillType)
        }
        if (mode !== 'normal') return this.calcFlatDamage(unit, enemy, base, damageType, skillType)
        if (this.checkMiss(unit, enemy)) return new DamageResult(0, false, damageType, true, skillType)

        // 真实伤害不能暴击, 其他伤害使用逻辑上下文中的确定性随机源判定暴击.
        const critical = damageType !== DamageType.True && this.checkCritical(unit, enemy)
        const multiplier = this.calcDefenseMultiplier(damageType, unit, enemy)
        const dealt = f(1 + f(unit.attributes.get(AttrKey.DamageDealt)! / 100))
        // DamageTaken 表示防守方伤害减免, 最大减免 90%.
        const taken = f(1 - f(Math.min(90, enemy.attributes.get(AttrKey.DamageTaken)!) / 100))
        const damage = f(f(f(f(base * this.criticalMultiplier(unit, critical)) * multiplier) * dealt) * taken)
        return this.applyBuffModifiers(
            unit,
            enemy,
            new DamageResult(Math.max(1, damage), critical, damageType, false, skillType)
        )
    }

    /**
     * 按照指定基础值计算装备或特殊机制产生的直接伤害.
     */
    calcFlatDamage(
        unit: Fighter,
        enemy: Fighter,
        base: number,
        damageType: DamageType,
        skillType: SkillType,
        canCritical = false
    ) {
        const critical = canCritical && this.checkCritical(unit, enemy)
        const damage = f(
            f(base * this.criticalMultiplier(unit, critical)) * this.calcDefenseMultiplier(damageType, unit, enemy)
        )
        return this.applyBuffModifiers(
            unit,
            enemy,
            new DamageResult(Math.max(1, damage), critical, damageType, false, skillType)
        )
    }

    private checkMiss(unit: Fighter, enemy: Fighter) {
        const dodge = f(enemy.attributes.get(AttrKey.Dodge)! - unit.attributes.get(AttrKey.HitChance)!)
        const rate = Math.min(maxDodgeRate, Math.max(0, dodge))
        return rate > 0 && this.context.random.next(100) < rate
    }

    private checkCritical(unit: Fighter, enemy: Fighter) {
        if (this.hasCriticalEffect(enemy, false)) return false
        if (this.hasCriticalEffect(unit, true)) return true
        const chance = unit.attributes.get(AttrKey.CriticalChance)!
        return chance > 0 && this.context.random.next(100) < chance
    }

    private criticalMultiplier(unit: Fighter, critical: boolean) {
        // 暴击倍率由基础 150% 加上额外暴击伤害组成.
        return critical ? f(1 + f(f(unit.attributes.get(AttrKey.CriticalDamage)! + 50) / 100)) : 1
    }

    private resolveSkillType(skillId: number): SkillType {
        return this.context.tables.SkillTemplate.find(skill => skill.Id === skillId)?.Type ?? SkillType.Common
    }

    private calcDefenseMultiplier(type: DamageType, unit: Fighter, enemy: Fighter) {
        if (type === DamageType.True) return 1
        // 先应用百分比穿透, 再扣除固定穿透, 最后使用防御常数形成递减收益.
        const magic = type === DamageType.Magic
        const pierce = Math.max(
            0,
            Math.min(100, unit.attributes.get(magic ? AttrKey.MagicResistPercentPierce : AttrKey.ArmorPercentPierce)!)
        )
        const flat = unit.attributes.get(magic ? AttrKey.MagicResistPierce : AttrKey.ArmorPierce)!
        const defense = enemy.attributes.get(magic ? AttrKey.MagicResist : AttrKey.Armor)!
        const effective = Math.max(0, f(f(defense * f(1 - f(pierce / 100))) - flat))
        return f(armorConstant / f(armorConstant + effective))
    }

    private applyBuffModifiers(unit: Fighter, enemy: Fighter, result: DamageResult) {
        const common = result.skillType === SkillType.Common
        let rate = 1
        for (const {runtime} of unit.equipment) {
            if (runtime instanceof BuffEffect_42_LowHpDamageBoost) rate = f(rate * runtime.getMultiplier(enemy))
        }
        for (const {runtime} of enemy.equipment) {
            if (runtime instanceof BuffEffect_48_CriticalDamageReduction) rate = f(rate * runtime.getMultiplier(result))
        }
        const reduction = common ? BuffEffect_57_CommonDamageReduction : BuffEffect_58_SkillDamageReduction
        for (const {runtime} of enemy.equipment) {
            if (runtime instanceof BuffEffect_50_SkillBlock && runtime.tryBlock(result)) return result.scale(0)
            if (runtime instanceof reduction) rate = f(rate * runtime.getMultiplier())
        }
        return result.scale(Math.max(0, rate))
    }
}

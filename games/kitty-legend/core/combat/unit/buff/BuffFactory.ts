import {BuffBox} from './BuffBox.ts'
import type {CombatAction} from '../../event/Events.ts'
import type {Buff} from './BuffService.ts'
import {BuffEffect_0_Default} from './effect/BuffEffect_0_Default.ts'
import {BuffEffect_6_Cooldown} from './effect/BuffEffect_6_Cooldown.ts'
import {BuffEffect_8_DefModify} from './effect/BuffEffect_8_DefModify.ts'
import {BuffEffect_14_Silence} from './effect/BuffEffect_14_Silence.ts'
import {BuffEffect_18_RealmDamage} from './effect/BuffEffect_18_RealmDamage.ts'
import {BuffEffect_21_Shelter} from './effect/BuffEffect_21_Shelter.ts'
import {BuffEffect_22_Immortal} from './effect/BuffEffect_22_Immortal.ts'
import {BuffEffect_30_CureModify} from './effect/BuffEffect_30_CureModify.ts'
import {BuffEffect_33_Forget} from './effect/BuffEffect_33_Forget.ts'
import type {BuffEffectRegistry} from './effect/BuffEffectRegistry.ts'
import {BuffEffect_32_Impact} from './effect/BuffEffect_32_Impact.ts'
import {BuffEffect_65_SkillImpactModifier} from './effect/BuffEffect_65_SkillImpactModifier.ts'
import {BuffEffect_34_MaxHpToAttribute} from './effect/BuffEffect_34_MaxHpToAttribute.ts'
import {BuffEffect_42_LowHpDamageBoost} from './effect/BuffEffect_42_LowHpDamageBoost.ts'
import {BuffEffect_46_ShieldBoost} from './effect/BuffEffect_46_ShieldBoost.ts'
import {BuffEffect_48_CriticalDamageReduction} from './effect/BuffEffect_48_CriticalDamageReduction.ts'
import {BuffEffect_50_SkillBlock} from './effect/BuffEffect_50_SkillBlock.ts'
import {BuffEffect_56_CommonLifeStealBoost} from './effect/BuffEffect_56_CommonLifeStealBoost.ts'
import {BuffEffect_57_CommonDamageReduction} from './effect/BuffEffect_57_CommonDamageReduction.ts'
import {BuffEffect_58_SkillDamageReduction} from './effect/BuffEffect_58_SkillDamageReduction.ts'
import {BuffEffect_60_ControlDurationUp} from './effect/BuffEffect_60_ControlDurationUp.ts'
import {BuffEffect_61_ControlDurationDown} from './effect/BuffEffect_61_ControlDurationDown.ts'
import {BuffEffect_1_Attr} from './effect/BuffEffect_1_Attr.ts'
import {BuffEffect_63_AttributeConvert} from './effect/BuffEffect_63_AttributeConvert.ts'
import {BuffEffect_66_StackAttribute} from './effect/BuffEffect_66_StackAttribute.ts'
import {BuffEffect_4_Dot} from './effect/BuffEffect_4_Dot.ts'
import {BuffEffect_64_Stack} from './effect/BuffEffect_64_Stack.ts'
import {BuffEffect_5_Coma} from './effect/BuffEffect_5_Coma.ts'
import {BuffEffect_20_Critical} from './effect/BuffEffect_20_Critical.ts'
import {BuffEffect_10_BuffResist} from './effect/BuffEffect_10_BuffResist.ts'
import {BuffEffect_13_SharedDamage} from './effect/BuffEffect_13_SharedDamage.ts'
import {BuffEffect_44_DeathProtection} from './effect/BuffEffect_44_DeathProtection.ts'
import {BuffEffect_23_DamageCeiling} from './effect/BuffEffect_23_DamageCeiling.ts'
import {BuffEffect_28_HpModifyAttr} from './effect/BuffEffect_28_HpModifyAttr.ts'
import {BuffEffect_11_Shield} from './effect/BuffEffect_11_Shield.ts'
import {BuffEffect_62_OverhealShield} from './effect/BuffEffect_62_OverhealShield.ts'
import {BuffEffect_67_ConditionAttribute} from './effect/BuffEffect_67_ConditionAttribute.ts'
import type {BuffEffectTemplate} from '../../../template/BuffEffectTemplate.ts'
import type {BuffEffectBase, BuffEffectHost} from './effect/BuffEffectBase.ts'
import {BuffEffectType} from './effect/BuffEffectType.ts'

type Constructor = new (template: BuffEffectTemplate, host: BuffEffectHost) => BuffEffectBase

/**
 * 根据效果类型创建每次挂载独占的效果实例.
 */
export class BuffFactory {
    /**
     * 为每次挂载独立创建效果和条件. 完成替换判定后才挂入单位.
     */
    static createBuffBox(
        instanceId: number,
        slot: number,
        config: Buff,
        host: BuffEffectHost,
        action: CombatAction,
        beforeEnergy: boolean
    ) {
        const effects = config.templates.map(template => this.createBuffEffect(template, host))
        const box = new BuffBox(instanceId, slot, config, host, action, beforeEnergy, effects)
        box.initialize()
        return box
    }

    private static readonly effects = new Map<BuffEffectType | 0, Constructor>([
        [0, BuffEffect_0_Default],
        [BuffEffectType.Cooldown, BuffEffect_6_Cooldown],
        [BuffEffectType.DefMod, BuffEffect_8_DefModify],
        [BuffEffectType.Silence, BuffEffect_14_Silence],
        [BuffEffectType.RealDamage, BuffEffect_18_RealmDamage],
        [BuffEffectType.Shelter, BuffEffect_21_Shelter],
        [BuffEffectType.Immortal, BuffEffect_22_Immortal],
        [BuffEffectType.CureModify, BuffEffect_30_CureModify],
        [BuffEffectType.Forget, BuffEffect_33_Forget],

        [BuffEffectType.MaxHpToAttribute, BuffEffect_34_MaxHpToAttribute],
        [BuffEffectType.LowHpDamageBoost, BuffEffect_42_LowHpDamageBoost],
        [BuffEffectType.ShieldBoost, BuffEffect_46_ShieldBoost],
        [BuffEffectType.CriticalDamageReduction, BuffEffect_48_CriticalDamageReduction],
        [BuffEffectType.SkillBlock, BuffEffect_50_SkillBlock],
        [BuffEffectType.CommonLifeStealBoost, BuffEffect_56_CommonLifeStealBoost],
        [BuffEffectType.CommonDamageReduction, BuffEffect_57_CommonDamageReduction],
        [BuffEffectType.SkillDamageReduction, BuffEffect_58_SkillDamageReduction],
        [BuffEffectType.ControlDurationUp, BuffEffect_60_ControlDurationUp],
        [BuffEffectType.ControlDurationDown, BuffEffect_61_ControlDurationDown],
        [BuffEffectType.SkillImpactModifier, BuffEffect_65_SkillImpactModifier],
        [BuffEffectType.Impact, BuffEffect_32_Impact],
        [BuffEffectType.Attr, BuffEffect_1_Attr],
        [BuffEffectType.AttributeConvert, BuffEffect_63_AttributeConvert],
        [BuffEffectType.StackAttribute, BuffEffect_66_StackAttribute],
        [BuffEffectType.Dot, BuffEffect_4_Dot],
        [BuffEffectType.Stack, BuffEffect_64_Stack],
        [BuffEffectType.Coma, BuffEffect_5_Coma],
        [BuffEffectType.MakeCritical, BuffEffect_20_Critical],
        [BuffEffectType.BuffResist, BuffEffect_10_BuffResist],
        [BuffEffectType.SharedDamage, BuffEffect_13_SharedDamage],
        [BuffEffectType.DeathProtection, BuffEffect_44_DeathProtection],
        [BuffEffectType.DamageCeiling, BuffEffect_23_DamageCeiling],
        [BuffEffectType.HpModifyAttr, BuffEffect_28_HpModifyAttr],
        [BuffEffectType.Shield, BuffEffect_11_Shield],
        [BuffEffectType.OverhealShield, BuffEffect_62_OverhealShield],
        [BuffEffectType.ConditionAttribute, BuffEffect_67_ConditionAttribute]
    ])

    /**
     * 安装原工程按数字注册的内置效果.
     */
    static registerBuiltins(registry: BuffEffectRegistry) {
        for (const [id, Effect] of this.effects) {
            registry.register('game:' + id, (template, host) => new Effect(template, host))
        }
    }

    /**
     * 根据配置创建 Buff 效果. 显式命名的 MOD 键优先.
     */
    static createBuffEffect(template: BuffEffectTemplate, host: BuffEffectHost): BuffEffectBase {
        return host.registry.create(template.Key || 'game:' + template.Effect, template, host)
    }
}

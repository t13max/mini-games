import {Impact_1_Attack} from './Impact_1_Attack.ts'
import {Impact_2_Buff} from './Impact_2_Buff.ts'
import {Impact_3_Breakup} from './Impact_3_Breakup.ts'
import {Impact_4_Move} from './Impact_4_Move.ts'
import {Impact_5_Summon} from './Impact_5_Summon.ts'
import {Impact_7_Cure} from './Impact_7_Cure.ts'
import {Impact_9_Respawn} from './Impact_9_Respawn.ts'
import {Impact_11_Migrate} from './Impact_11_Migrate.ts'
import {Impact_12_Zone} from './Impact_12_Zone.ts'
import {Impact_13_ModLife} from './Impact_13_ModLife.ts'
import {Impact_14_Execute} from './Impact_14_Execute.ts'
import {Impact_16_DotIgnite} from './Impact_16_DotIgnite.ts'
import {Impact_17_Energy} from './Impact_17_Energy.ts'
import {Impact_18_HpDamage} from './Impact_18_HpDamage.ts'
import {Impact_19_LaunchProjectile} from './Impact_19_LaunchProjectile.ts'
import {Impact_20_Stack} from './Impact_20_Stack.ts'
import {Impact_21_ContextDamage} from './Impact_21_ContextDamage.ts'
import {Impact_22_SetHpRate} from './Impact_22_SetHpRate.ts'
import {Impact_23_HpBalance} from './Impact_23_HpBalance.ts'
import {Impact_24_ContextAttribute} from './Impact_24_ContextAttribute.ts'
import {Impact_25_ContextAttack} from './Impact_25_ContextAttack.ts'
import {Impact_26_AttackEffect} from './Impact_26_AttackEffect.ts'
import {ServiceBase} from '../../../../framework/service/ServiceBase.ts'
import {ImpactType} from './ImpactType.ts'
import type {ImpactExecution} from './ImpactBase.ts'
import type {ImpactTemplate} from '../../../template/Templates.ts'
import type {IImpact} from './IImpact.ts'

type Constructor = new (execution: ImpactExecution, template: ImpactTemplate) => IImpact
/**
 * 创建单次技能效果的工厂.
 */
export type ImpactFactory = (execution: ImpactExecution, template: ImpactTemplate) => IImpact

/**
 * Impact 注册中心.
 */
export class ImpactRegistry extends ServiceBase {
    private readonly factories = new Map<string, ImpactFactory>()

    /**
     * 注册原版内置效果. 扩展按清单指定的命名空间注册.
     */
    override initialize() {
        const builtins = new Map<ImpactType, Constructor>([
            [ImpactType.Attack, Impact_1_Attack],
            [ImpactType.Buff, Impact_2_Buff],
            [ImpactType.Breakup, Impact_3_Breakup],
            [ImpactType.Move, Impact_4_Move],
            [ImpactType.Summon, Impact_5_Summon],
            [ImpactType.Cure, Impact_7_Cure],
            [ImpactType.Respawn, Impact_9_Respawn],
            [ImpactType.MigrateBuff, Impact_11_Migrate],
            [ImpactType.Zone, Impact_12_Zone],
            [ImpactType.ModBuffLife, Impact_13_ModLife],
            [ImpactType.Execute, Impact_14_Execute],
            [ImpactType.DotIgnite, Impact_16_DotIgnite],
            [ImpactType.Energy, Impact_17_Energy],
            [ImpactType.HpDamage, Impact_18_HpDamage],
            [ImpactType.LaunchProjectile, Impact_19_LaunchProjectile],
            [ImpactType.Stack, Impact_20_Stack],
            [ImpactType.ContextDamage, Impact_21_ContextDamage],
            [ImpactType.SetHpRate, Impact_22_SetHpRate],
            [ImpactType.HpBalance, Impact_23_HpBalance],
            [ImpactType.ContextAttribute, Impact_24_ContextAttribute],
            [ImpactType.ContextAttack, Impact_25_ContextAttack],
            [ImpactType.AttackEffect, Impact_26_AttackEffect]
        ])
        for (const [type, Effect] of builtins)
            this.register('game:' + type, (execution, template) => new Effect(execution, template))
    }

    /**
     * 注册 Impact 工厂.
     */
    register(key: string, factory: ImpactFactory) {
        this.factories.set(key.toLowerCase(), factory)
    }

    /**
     * 根据显式键或模板编号创建 Impact.
     */
    create(key: string, execution: ImpactExecution, template: ImpactTemplate) {
        const resolvedKey = key || 'game:' + template.Impact
        const factory = this.factories.get(resolvedKey.toLowerCase())
        if (!factory) throw Error('未注册的 Impact ' + resolvedKey + ', 模板 ' + template.Id)
        return factory(execution, template)
    }

    /**
     * 清空注册.
     */
    clear() {
        this.factories.clear()
    }

    /**
     * 清空技能效果注册.
     */
    override shutdown() {
        this.clear()
    }
}

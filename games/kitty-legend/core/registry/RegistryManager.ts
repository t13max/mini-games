import {BuffEffectAttribute, ImpactAttribute, ConditionAttribute} from './RegistryAttributes.ts'
import type {ConditionCreator} from '../combat/unit/buff/condition/ConditionFactory.ts'
import {ServiceBase} from '../service/ServiceBase.ts'
import {BuffFactory} from '../combat/unit/buff/BuffFactory.ts'
import {BuffEffectRegistry} from '../combat/unit/buff/effect/BuffEffectRegistry.ts'
import {ImpactRegistry} from '../combat/unit/impact/ImpactRegistry.ts'
import type {CombatAssembly, CombatRegistration} from './RegistryAttributes.ts'

/**
 * 注册表管理器. 原版命名空间为 game, 后加载的同名实现按原版字典赋值规则覆盖.
 */
export class RegistryManager extends ServiceBase {
    /**
     * 增益效果注册中心.
     */
    readonly buffEffects = new BuffEffectRegistry()

    /**
     * 技能效果注册中心.
     */
    readonly impacts = new ImpactRegistry()

    /**
     * 当前战斗可用的条件工厂.
     */
    readonly conditions = new Map<string, ConditionCreator>()

    constructor(private readonly registrations: readonly CombatRegistration[] = []) {
        super()
    }

    /**
     * 装配原版和本场启用的 MOD. 任一入口失败时清理已注册实现.
     */
    override initialize() {
        this.shutdown()
        try {
            BuffFactory.registerBuiltins(this.buffEffects)
            this.impacts.initialize()
            for (const {namespace, assembly} of this.registrations) this.scanAssembly(assembly, namespace)
        } catch (error) {
            this.shutdown()
            throw error
        }
    }

    /**
     * 使用 TS 入口显式导出的工厂代替程序集反射.
     */
    scanAssembly(assembly: CombatAssembly, modNamespace: string) {
        for (const [key, factory] of Object.entries(assembly.buffEffects ?? {})) {
            if (typeof factory !== 'function') throw Error('BuffEffect 工厂无效 ' + key)
            this.buffEffects.register(new BuffEffectAttribute(key).resolveKey(modNamespace), factory)
        }
        for (const [key, factory] of Object.entries(assembly.impacts ?? {})) {
            if (typeof factory !== 'function') throw Error('Impact 工厂无效 ' + key)
            this.impacts.register(new ImpactAttribute(key).resolveKey(modNamespace), factory)
        }
        for (const [key, creator] of Object.entries(assembly.conditions ?? {})) {
            if (typeof creator !== 'function') throw Error('Condition 工厂无效 ' + key)
            this.conditions.set(new ConditionAttribute(key).resolveKey(modNamespace), creator)
        }
    }

    /**
     * 关闭并清理全部战斗实现注册.
     */
    override shutdown() {
        this.buffEffects.shutdown()
        this.impacts.shutdown()
        this.conditions.clear()
    }
}

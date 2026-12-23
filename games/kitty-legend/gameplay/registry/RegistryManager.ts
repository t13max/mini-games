import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {BuffEffectAttribute, ImpactAttribute, ConditionAttribute} from './RegistryAttributes.ts'
import type {ConditionCreator} from '../combat/unit/buff/condition/ConditionFactory.ts'
import * as BuffFactory from '../combat/unit/buff/BuffFactory.ts'
import {BuffEffectRegistry} from '../combat/unit/buff/effect/BuffEffectRegistry.ts'
import {ImpactRegistry} from '../combat/unit/impact/ImpactRegistry.ts'
import type {CombatAssembly, CombatRegistration} from './RegistryAttributes.ts'

/**
 * 每套配置共享工厂, 单场战斗只持有效果实例.
 */
export class RegistryManager extends ServiceBase {
    private builtin?: Factories

    private active?: {registrations: readonly CombatRegistration[]; factories: Factories}

    /**
     * 启动时注册原版效果.
     */
    override initialize() {
        this.builtin ??= new Factories()
    }

    /**
     * 按 Mod 依赖顺序注册完整的扩展组合.
     */
    register(registrations: readonly CombatRegistration[]) {
        const factories = new Factories()
        for (const {namespace, assembly} of registrations) factories.scanAssembly(assembly, namespace)
        this.active = {registrations, factories}
    }

    /**
     * 独立工具可单独加载原版. 已卸载的扩展不能被旧表重新激活.
     */
    resolve(registrations?: readonly CombatRegistration[]) {
        if (!registrations) return (this.builtin ??= new Factories())
        if (this.active?.registrations !== registrations) throw Error('战斗扩展尚未加载或已卸载')
        return this.active.factories
    }

    /**
     * 关闭时释放工厂, 不在单场战斗停止时清理共享资源.
     */
    override shutdown() {
        this.builtin = undefined
        this.active = undefined
    }
}

/**
 * 按注册顺序覆盖同名实现.
 */
class Factories {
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

    constructor() {
        BuffFactory.registerBuiltins(this.buffEffects)
        this.impacts.initialize()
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
}

import * as Constants from '../../framework/defines/Constants.ts'
import type {ConditionCreator} from '../combat/unit/buff/condition/ConditionFactory.ts'
import type {BuffEffectFactory} from '../combat/unit/buff/effect/BuffEffectRegistry.ts'
import type {ImpactFactory} from '../combat/unit/impact/ImpactRegistry.ts'

/**
 * 可信代码入口声明的战斗实现. 对应原版 BuffEffect 和 Impact 标记.
 */
export interface CombatAssembly {
    /**
     * 条件工厂. 配置可通过命名空间和键引用.
     */
    readonly conditions?: Readonly<Record<string, ConditionCreator>>

    /**
     * 增益效果工厂.
     */
    readonly buffEffects?: Readonly<Record<string, BuffEffectFactory>>

    /**
     * 技能效果工厂.
     */
    readonly impacts?: Readonly<Record<string, ImpactFactory>>
}

/**
 * 按依赖顺序绑定到当前配置快照的代码入口.
 */
export interface CombatRegistration {
    /**
     * 清单命名空间.
     */
    readonly namespace: string

    /**
     * 宿主已编译的实现.
     */
    readonly assembly: CombatAssembly
}

/**
 * 随试战或副本的表快照复制, 不作为表名枚举, 不写入存档和外部 JSON.
 */
export const combatRegistrations = Symbol('combatRegistrations')

/**
 * 与配置快照绑定的战斗扩展.
 */
export interface CombatExtensions {
    /**
     * 当前快照内启用的战斗扩展.
     */
    readonly [combatRegistrations]?: readonly CombatRegistration[]
}

/**
 * 短键补充当前命名空间, 完整键允许跨 MOD 引用.
 */
abstract class RegistryAttribute {
    constructor(readonly key: string) {
        if (!key.trim()) throw Error('注册键不能为空')
    }

    /**
     * 保留显式前缀, 为短键补齐当前命名空间.
     */
    resolveKey(namespace: string) {
        if (!namespace.trim()) throw Error('注册命名空间不能为空')
        return (this.key.includes(Constants.COLON) ? this.key : namespace + ':' + this.key).toLowerCase()
    }
}

/**
 * 声明 BuffEffect 注册键.
 */
export class BuffEffectAttribute extends RegistryAttribute {}

/**
 * 声明 Impact 注册键.
 */
export class ImpactAttribute extends RegistryAttribute {}

/**
 * 声明 Condition 注册键.
 */
export class ConditionAttribute extends RegistryAttribute {}

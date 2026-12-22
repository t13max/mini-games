import type {Ongoing_1_Time} from '../condition/Ongoing_1_Time.ts'
import type {ConditionRegistry} from '../condition/ConditionFactory.ts'
import type {TriggerContext} from '../../../CombatTriggerContext.ts'
import type {BuffEffectRegistry} from './BuffEffectRegistry.ts'
import type {CombatEventBus} from '../../../event/CombatEventBus.ts'
import type {CombatTables, Fighter} from '../../../CombatScenario.ts'
import {BuffStatus} from '../BuffStatus.ts'
import type {BuffAffectType} from '../BuffAffectType.ts'
import {AttrKey} from '../../attr/AttrKey.ts'

/**
 * 效果模板.
 */
export type BuffEffectTemplate = CombatTables['BuffEffectTemplate'][number]

/**
 * 持有者, 施加者和效果运行时使用的属性操作.
 */
export interface BuffEffectHost {
    /**
     * 本场战斗的效果注册中心.
     */
    readonly registry: BuffEffectRegistry

    /**
     * 当前战斗的条件扩展.
     */
    readonly conditions?: ConditionRegistry

    /**
     * 是否在回能之前注册.
     */
    readonly beforeEnergy?: boolean

    /**
     * 所属容器的模板编号. 装备使用负编号.
     */
    readonly buffId: number

    /**
     * 当前逻辑时间.
     */
    readonly currentTime: number

    /**
     * 挂载时继承的行动.
     */
    readonly action: {ActionId: number; SkillId: number}

    /**
     * 在原行动上下文中执行条件触发的效果.
     */
    executeImpact(
        executor: Fighter,
        target: Fighter,
        action: {ActionId: number; SkillId: number},
        impactId: number,
        condition: string,
        value: number,
        secondaryValue: number,
        generatorId: number,
        metadata?: Partial<TriggerContext>
    ): void

    /**
     * 当前战斗的事件总线.
     */
    readonly events: CombatEventBus

    /**
     * 获取关联层数和满层上限.
     */
    stack(templateId: number): {count: number; limit: number} | undefined

    /**
     * 是否处于无法行动的控制状态.
     */
    isStunned(): boolean

    /**
     * 对持有者结算持续伤害.
     */
    damage(base: number, damageType: number, dotType: number, direct: boolean): void

    /**
     * 持有单位.
     */
    readonly target: Fighter

    /**
     * 施加单位.
     */
    readonly generator: Fighter

    /**
     * 查询持有者身上生效的效果模板.
     */
    hasEffect(templateId: number): boolean

    /**
     * 修改属性贡献.
     */
    modify(attrs: {key: number; value: number}[], multiplier: number): void
}

/**
 * 战斗效果接口.
 */
export interface IBuffEffect {
    /**
     * 读取效果类型编号.
     */
    getEffectId(): number

    /**
     * 当前效果是否包含指定的行为标记.
     */
    containsAffect(type: BuffAffectType): boolean

    /**
     * 初始化时绑定该效果自己的持续时间条件.
     */
    initialize(timers: readonly Ongoing_1_Time[]): void

    /**
     * 缩短效果持续时间.
     */
    reduceDuration(seconds: number): void

    /**
     * 延长效果持续时间.
     */
    increaseDuration(seconds: number): void

    /**
     * 返回时间条件的总时长, 无时间条件时为零.
     */
    getDuration(): number

    /**
     * 同类型效果由具体实现决定如何叠加.
     */
    addon(incoming: IBuffEffect): void

    /**
     * 相同模板间保留已消耗时间与额外持续时间.
     */
    migrateTo(target: IBuffEffect): void

    /**
     * 效果模板.
     */
    readonly template: BuffEffectTemplate

    /**
     * 挂载到单位.
     */
    onHook2Host(): void

    /**
     * 推进效果.
     */
    tick(deltaTime: number): void

    /**
     * 卸载效果.
     */
    destroy(): void

    /**
     * 查询当前状态.
     */
    getBuffStatus(): BuffStatus
}

/**
 * 维护效果从挂载到移除的生命周期.
 */
export abstract class BuffEffectBase implements IBuffEffect {
    private timers: readonly Ongoing_1_Time[] = []

    /**
     * 初始化时绑定该效果自己的持续时间条件.
     */
    initialize(timers: readonly Ongoing_1_Time[]): void {
        this.timers = timers
    }

    /**
     * 缩短效果持续时间.
     */
    reduceDuration(seconds: number): void {
        this.increaseDuration(-seconds)
    }

    /**
     * 延长效果持续时间.
     */
    increaseDuration(seconds: number): void {
        for (const timer of this.timers) timer.changeDuration(seconds)
    }

    /**
     * 返回时间条件的总时长, 无时间条件时为零.
     */
    getDuration(): number {
        return this.timers[0]?.getDuration() ?? 0
    }

    /**
     * 同类型效果由具体实现决定如何叠加.
     */
    addon(incoming: IBuffEffect): void {
        if (this.getEffectId() === incoming.getEffectId()) this.onAddon(incoming)
    }

    /**
     * 相同模板间保留已消耗时间与额外持续时间.
     */
    migrateTo(target: IBuffEffect): void {
        if (!(target instanceof BuffEffectBase) || target.template.Id !== this.template.Id) return
        this.timers.forEach((timer, i) => timer.migrateTo(target.timers[i]!))
        this.onMigrate(target)
    }

    protected onAddon(_incoming: IBuffEffect) {}

    protected onMigrate(_target: IBuffEffect) {}

    private status = BuffStatus.Attached

    protected readonly affects = new Set<BuffAffectType>()

    constructor(readonly template: BuffEffectTemplate, protected readonly host: BuffEffectHost) {}

    /**
     * 返回注册时使用的效果类型编号.
     */
    getEffectId() {
        return this.template.Effect
    }

    /**
     * 查询当前状态.
     */
    getBuffStatus() {
        return this.status
    }

    /**
     * 查询当前行为标记.
     */
    containsAffect(type: BuffAffectType) {
        return this.status === BuffStatus.Active && this.affects.has(type)
    }

    /**
     * 挂载时只激活一次.
     */
    onHook2Host() {
        if (this.status !== BuffStatus.Attached) return
        this.status = BuffStatus.Active
        this.onActive()
    }

    /**
     * 卸载时撤销效果和行为标记.
     */
    destroy() {
        if (this.status === BuffStatus.Removed) return
        if (this.status === BuffStatus.Active) this.onInactive()
        this.affects.clear()
        this.status = BuffStatus.Removed
    }

    /**
     * 非周期效果无需每帧更新.
     */
    tick(_deltaTime: number) {}

    protected onActive() {}

    protected onInactive() {}

    protected getAttribute(unit: Fighter, key: AttrKey) {
        if (key === AttrKey.Hp) return unit.hp
        if (key === AttrKey.HpLimit) return unit.maxHp
        if (key === AttrKey.Energy) return unit.energy
        return unit.attributes.get(key) ?? 0
    }
}

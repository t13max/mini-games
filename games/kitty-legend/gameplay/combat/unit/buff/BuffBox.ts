import type {CombatAction} from '../../event/Events.ts'
import * as ConditionFactory from './condition/ConditionFactory.ts'
import {EventCondition} from './condition/EventCondition.ts'
import {Event_0_Direct} from './condition/Event_0_Direct.ts'
import {Event_19_HpRate} from './condition/Event_19_HpRate.ts'
import {Event_27_OutOfCombatInterval} from './condition/Event_27_OutOfCombatInterval.ts'
import {OngoingCondition} from './condition/OngoingCondition.ts'
import {ConditionType} from './condition/ConditionType.ts'
import type {ConditionEvent} from './condition/ConditionEvent.ts'
import {TriggerContext} from '../../context/CombatTriggerContext.ts'
import {OnBuffActiveEvent, TryActiveBuffEvent} from '../../event/Events.ts'
import type {BuffPurpose} from './BuffPurpose.ts'
import type {ReplaceRule} from './ReplaceRule.ts'
import {DisposedRule} from './DisposedRule.ts'
import {Constants} from '../../Constants.ts'
import {BuffEffect_64_Stack} from './effect/BuffEffect_64_Stack.ts'
import type {Buff} from './BuffService.ts'
import type {BuffAffectType} from './BuffAffectType.ts'
import {BuffStatus} from './BuffStatus.ts'
import {Ongoing_1_Time} from './condition/Ongoing_1_Time.ts'
import type {BuffEffectBase, BuffEffectHost} from './effect/BuffEffectBase.ts'
import {BuffEffect_11_Shield} from './effect/BuffEffect_11_Shield.ts'
import {ShieldEffectBase} from './effect/IShieldEffect.ts'

/**
 * 单次 Buff 挂载的运行时接口.
 */
export interface IBuffBox {
    /**
     * 增益编号.
     */
    readonly id: number

    /**
     * 增益模板.
     */
    readonly template: Buff['buff']

    /**
     * 来源行动编号.
     */
    readonly actionId: number

    /**
     * 来源技能编号.
     */
    readonly skillId: number

    /**
     * 移除条件组合规则.
     */
    readonly disposedRule: DisposedRule

    /**
     * 增益或减益用途.
     */
    readonly buffPurpose: BuffPurpose

    /**
     * 容器内的效果实例.
     */
    readonly buffEffects: readonly BuffEffectBase[]

    /**
     * 按模板查询增益编号.
     */
    getBuffId(): number

    /**
     * 能否驱散.
     */
    canBreak(): boolean

    /**
     * 是否可见.
     */
    visible(): boolean

    /**
     * 优先级.
     */
    priority(): number

    /**
     * 最大层数.
     */
    maxStack(): number

    /**
     * 获取互斥列表.
     */
    getMuteList(): readonly number[]

    /**
     * 替换规则.
     */
    getReplaceRule(): ReplaceRule

    /**
     * 持有单位编号.
     */
    readonly ownerId: number

    /**
     * 施加者编号.
     */
    readonly generatorId: number

    /**
     * 初始化效果.
     */
    initialize(): void

    /**
     * 挂载到持有者时激活直接生效的效果.
     */
    onHook2Host(): void

    /**
     * 向同模板容器迁移效果状态.
     */
    migrateTo(target: BuffBox): void

    /**
     * 追加同一增益的效果.
     */
    addon(incoming: IBuffBox): void

    /**
     * 推进逻辑帧.
     */
    tick(deltaTime: number): void

    /**
     * 撤销本次挂载产生的效果.
     */
    destroy(): void
}

/**
 * 独立保存 Buff 的效果实例, 层数, 周期和移除条件.
 */
export class BuffBox implements IBuffBox {
    private readonly conditions = new Map<
        BuffEffectBase,
        {
            active: (EventCondition | OngoingCondition)[]
            disposed: (EventCondition | OngoingCondition)[]
            expired: boolean
        }
    >()

    private readonly listeners: EventCondition[] = []

    /**
     * 增益编号.
     */
    get id(): number {
        return this.instanceId
    }

    /**
     * 增益模板.
     */
    get template(): Buff['buff'] {
        return this.config.buff
    }

    /**
     * 来源行动编号.
     */
    get actionId(): number {
        return this.action.ActionId
    }

    /**
     * 来源技能编号.
     */
    get skillId(): number {
        return this.action.SkillId
    }

    /**
     * 移除条件组合规则.
     */
    get disposedRule(): DisposedRule {
        return this.template.DisposedRule
    }

    /**
     * 增益或减益用途.
     */
    get buffPurpose(): BuffPurpose {
        return this.template.Purpose
    }

    /**
     * 容器内的效果实例.
     */
    get buffEffects(): readonly BuffEffectBase[] {
        return this.effects
    }

    /**
     * 按模板查询增益编号.
     */
    getBuffId(): number {
        return this.config.id
    }

    /**
     * 能否驱散.
     */
    canBreak(): boolean {
        return !!this.template.CanBreak
    }

    /**
     * 是否可见.
     */
    visible(): boolean {
        return !!this.template.Visible
    }

    /**
     * 优先级.
     */
    priority(): number {
        return this.template.Priority
    }

    /**
     * 最大层数.
     */
    maxStack(): number {
        return this.template.MaxStack
    }

    /**
     * 获取互斥列表.
     */
    getMuteList(): readonly number[] {
        return this.template.Mutes
    }

    /**
     * 替换规则.
     */
    getReplaceRule(): ReplaceRule {
        return this.template.ReplaceRule
    }

    private status = BuffStatus.Attached

    /**
     * 当前层数.
     */
    get count() {
        return this.getEffect(BuffEffect_64_Stack)?.count ?? 0
    }

    constructor(
        readonly instanceId: number,
        readonly slot: number,
        readonly config: Buff,
        readonly host: BuffEffectHost,
        public action: CombatAction,
        readonly beforeEnergy: boolean,
        private readonly effects: BuffEffectBase[]
    ) {}

    /**
     * 按模板解析条件并注册监听, 尚未挂载时不激活效果.
     */
    initialize() {
        const {host} = this
        const parse = (text: string) =>
            ConditionFactory.createConditionList(
                host.target,
                text,
                host.currentTime,
                id => host.hasEffect(id),
                host.conditions
            )
        for (const effect of this.effects) {
            const template = effect.template
            const active = parse(template.ActiveCondition)
            const disposed = parse(template.DisposedCondition)
            const state = {active, disposed, expired: false}
            effect.initialize(disposed.filter(condition => condition instanceof Ongoing_1_Time))
            this.conditions.set(effect, state)
            for (const condition of active) {
                if (condition instanceof EventCondition) {
                    condition.register(() => this.activate(effect))
                    this.listeners.push(condition)
                }
            }
            for (const condition of disposed) {
                if (condition instanceof EventCondition) {
                    condition.register(() => {
                        state.expired = true
                    })
                    this.listeners.push(condition)
                }
            }
        }
    }

    /**
     * 持有单位编号.
     */
    get ownerId() {
        return this.host.target.id
    }

    /**
     * 施加者编号.
     */
    get generatorId() {
        return this.host.generator.id
    }

    /**
     * 按类型查询效果实例.
     */
    getEffect<T extends BuffEffectBase>(type: abstract new (...args: never[]) => T) {
        return this.effects.find(
            (effect): effect is T => effect instanceof type && effect.getBuffStatus() === BuffStatus.Active
        )
    }

    /**
     * 按表格顺序取得全部生效的同类效果.
     */
    getBuffEffectList<T extends BuffEffectBase>(type: abstract new (...args: never[]) => T) {
        return this.effects.filter(
            (effect): effect is T => effect instanceof type && effect.getBuffStatus() === BuffStatus.Active
        )
    }

    /**
     * 已消耗的护盾不参与效果存在性判定.
     */
    hasEffect(templateId: number) {
        if (this.status !== BuffStatus.Active) return false
        const effect = this.effects.find(item => item.template.Id === templateId)
        if (!effect) return false
        return (
            effect.getBuffStatus() === BuffStatus.Active &&
            (!(effect instanceof ShieldEffectBase) || effect.remaining > 0.001)
        )
    }

    /**
     * 是否包含指定行为标记.
     */
    containsAffect(type: BuffAffectType) {
        return this.effects.some(effect => effect.containsAffect(type))
    }

    /**
     * 依照配置顺序挂载效果.
     */
    onHook2Host() {
        if (this.status !== BuffStatus.Attached) return
        for (const [effect, {active}] of this.conditions) {
            if (!active.length || active.some(condition => condition instanceof Event_0_Direct)) this.activate(effect)
        }
    }

    private activate(effect: BuffEffectBase) {
        if (this.status === BuffStatus.Removed || effect.getBuffStatus() !== BuffStatus.Attached) return
        if (this.status === BuffStatus.Attached) {
            if (!this.host.events.try(new TryActiveBuffEvent(this))) return
            this.status = BuffStatus.Active
            effect.onHook2Host()
            this.host.events.on(new OnBuffActiveEvent(this))
        } else effect.onHook2Host()
    }

    /**
     * 模板内任一激活或移除条件满足时切换对应效果的生命周期.
     */
    dispatch(event: ConditionEvent) {
        if (this.status === BuffStatus.Removed) return
        for (const condition of this.listeners) {
            if (condition instanceof Event_19_HpRate && event.type === ConditionType.Attribute) {
                condition.handleAttributeUpdate(value => condition.match(new TriggerContext({value})))
            } else if (condition instanceof Event_27_OutOfCombatInterval && event.type === ConditionType.BeDamage) {
                condition.handleDamage(this.host.currentTime)
            } else if (condition.matches(event)) {
                condition.match(TriggerContext.empty)
            }
        }
        this.releaseExpired()
    }

    /**
     * 各效果独立推进时间, 次数和值条件. 到期的周期效果不再结算最后一次伤害.
     */
    tick(deltaTime: number) {
        if (this.status === BuffStatus.Removed) return
        for (const [effect, state] of this.conditions) {
            if (state.expired) continue
            for (const conditions of [state.active, state.disposed]) {
                for (const condition of conditions) {
                    if (condition instanceof OngoingCondition) condition.tick(deltaTime)
                    else condition.tick(deltaTime, this.host.currentTime, () => condition.match(TriggerContext.empty))
                }
            }
            if (state.active.some(ongoingMatches)) this.activate(effect)
            if (effect.getBuffStatus() !== BuffStatus.Active) continue
            if (
                state.disposed.some(ongoingMatches) ||
                (effect instanceof BuffEffect_11_Shield && effect.value?.isMatch())
            )
                state.expired = true
            if (!state.expired) effect.tick(deltaTime)
        }
        this.releaseExpired()
    }

    private releaseExpired() {
        if (this.disposedRule !== DisposedRule.All) return
        for (const [effect, state] of this.conditions) if (state.expired) effect.destroy()
    }

    /**
     * 按模板要求在任意或全部效果移除后销毁容器.
     */
    isExpired() {
        for (const state of this.conditions.values()) {
            if (this.disposedRule === DisposedRule.Any && state.expired) return true
            if (this.disposedRule === DisposedRule.All && !state.expired) return false
        }
        return this.disposedRule === DisposedRule.All
    }

    /**
     * 是否配置有限的持续时间.
     */
    get timed() {
        return this.effects.some(effect => effect.getDuration() > 0)
    }

    /**
     * 按原始秒数分别修正控制时长.
     */
    increaseDuration(rate: number) {
        for (const effect of this.effects)
            effect.increaseDuration(Math.fround(Math.fround(effect.getDuration() * rate) / Constants.MAX_RATE))
    }

    /**
     * 调整持续时间.
     */
    changeDuration(delta: number) {
        for (const effect of this.effects) {
            if (delta < 0) effect.reduceDuration(-delta)
            else effect.increaseDuration(delta)
        }
    }

    /**
     * 只迁移时间条件和原行动, 新容器重新计算层数和持续伤害周期.
     */
    migrateTo(target: BuffBox) {
        target.action = this.action
        for (const effect of this.effects) for (const next of target.buffEffects) effect.migrateTo(next)
    }

    /**
     * 重复挂载时根据效果类型执行叠加.
     */
    addon(incoming: IBuffBox) {
        if (this.status !== BuffStatus.Active || this.getBuffId() !== incoming.getBuffId()) return
        for (const effect of this.effects) for (const extra of incoming.buffEffects) effect.addon(extra)
    }

    /**
     * 移除本次挂载产生的效果.
     */
    destroy() {
        if (this.status === BuffStatus.Removed) return
        this.status = BuffStatus.Removed
        for (const listener of this.listeners) listener.unregister()
        for (const effect of this.effects) effect.destroy()
    }
}

function ongoingMatches(condition: OngoingCondition | EventCondition) {
    return condition instanceof OngoingCondition && condition.isMatch()
}

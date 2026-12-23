import {OnStackChangedEvent} from '../../../event/Events.ts'
import type {CombatAction} from '../../../event/Events.ts'
import type {TriggerContext} from '../../../context/CombatTriggerContext.ts'
import {ConditionType} from '../condition/ConditionType.ts'
import {Event_23_StackChanged} from '../condition/Event_23_StackChanged.ts'
import type {BuffEffectTemplate} from '../../../../template/Templates.ts'
import {BuffEffectBase, type BuffEffectHost} from './BuffEffectBase.ts'
import * as ConditionFactory from '../condition/ConditionFactory.ts'
import {Event_0_Direct} from '../condition/Event_0_Direct.ts'
import {BuffStatus} from '../BuffStatus.ts'
import type {Fighter} from '../../../scenario/CombatScenario.ts'
import type {EventCondition} from '../condition/EventCondition.ts'

/**
 * 在通用事件条件匹配时执行一个 Impact.
 */
export class BuffEffect_32_Impact extends BuffEffectBase {
    /**
     * 监听触发事件的条件.
     */
    readonly condition: EventCondition

    private readonly triggerCounts = new Map<number, number>()

    private readonly readyTimes = new Map<number, number>()

    private unregisterStack?: () => void

    private isExecuting = false

    /**
     * 创建事件触发 Impact 效果. Param11 为事件条件, Param2 为每 N 次, Param3 为冷却 0.01 秒, Param4 为 0 全局或 1 每目标, Param5 为 0 宿主执行或 1 Buff 来源执行.
     */
    constructor(template: BuffEffectTemplate, host: BuffEffectHost) {
        super(template, host)
        this.condition = ConditionFactory.createEventCondition(
            host.target,
            template.Param11,
            host.currentTime,
            host.conditions
        )
        if (template.Param2 < 0) throw Error('每 N 次参数不能小于 0')
        if (template.Param3 < 0) throw Error('冷却时间不能小于 0')
        if (![0, 1].includes(template.Param4)) throw Error('冷却作用域必须为 0 或 1')
        if (![0, 1].includes(template.Param5)) throw Error('Impact 执行者模式必须为 0 或 1')
    }

    /**
     * 装备在单位的回能模块之前注册.
     */
    get equipment() {
        return this.host.buffId < 0
    }

    /**
     * 装备和自身被动先于回能模块挂载, 战斗中附加的效果后结算.
     */
    get beforeEnergy() {
        return this.host.beforeEnergy ?? this.equipment
    }

    protected override onActive() {
        // 层数投影和触发器按模板顺序订阅同一事件. 消耗触发的新层数必须先于后续投影生效.
        if (this.condition instanceof Event_23_StackChanged) {
            this.unregisterStack = this.host.events.register(OnStackChangedEvent, event => {
                if (
                    event.generatorId !== this.host.target.id ||
                    !this.condition.matches({
                        type: ConditionType.StackChanged,
                        effectTemplateId: event.effectTemplateId,
                        isConsumed: event.isConsumed
                    })
                )
                    return
                this.handleTrigger(
                    this.host.target,
                    {ActionId: event.actionId, SkillId: event.skillId},
                    event.value,
                    event.current
                )
            })
            return
        }
        this.host.target.listeners.push(this)
        if (this.condition instanceof Event_0_Direct) this.handleTrigger(this.host.target, this.host.action)
    }

    protected override onInactive() {
        this.unregisterStack?.()
        this.unregisterStack = undefined
        this.host.target.listeners = this.host.target.listeners.filter(listener => listener !== this)
        this.triggerCounts.clear()
        this.readyTimes.clear()
    }

    /**
     * 推进固定间隔事件条件.
     */
    override tick(deltaTime: number) {
        if (this.getBuffStatus() !== BuffStatus.Active || !this.host.target.hp) return
        this.condition.tick(deltaTime, this.host.currentTime, () =>
            this.handleTrigger(this.host.target, this.host.action)
        )
    }

    /**
     * 同一效果不可重入. 每目标模式下触发次数和冷却均独立.
     */
    handleTrigger(
        target: Fighter,
        action: CombatAction,
        value = 0,
        secondaryValue = 0,
        generatorId = this.host.target.id,
        metadata?: Partial<TriggerContext>
    ) {
        if (this.isExecuting || this.getBuffStatus() !== BuffStatus.Active) return
        const original = this.template.Param6 === 1 ? this.host.target : target
        if (!this.canExecute(this.template.Param4 === 1 ? original.id : 0)) return
        const executor = this.template.Param5 === 1 ? this.host.generator : this.host.target
        if (executor !== this.host.target && !executor.hp) return
        this.isExecuting = true
        try {
            this.host.executeImpact(
                executor,
                original,
                action.ActionId ? action : this.host.action,
                this.template.Param1,
                this.condition.key,
                value,
                secondaryValue,
                generatorId,
                metadata
            )
        } finally {
            this.isExecuting = false
        }
    }

    private canExecute(scopeId: number) {
        const count = (this.triggerCounts.get(scopeId) ?? 0) + 1
        this.triggerCounts.set(scopeId, count)
        if (count % Math.max(1, this.template.Param2) !== 0) return false
        if (this.host.currentTime < (this.readyTimes.get(scopeId) ?? 0)) return false
        this.readyTimes.set(scopeId, Math.fround(this.host.currentTime + Math.fround(this.template.Param3 / 100)))
        return true
    }
}

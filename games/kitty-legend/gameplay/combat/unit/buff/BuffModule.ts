import type {ConditionEvent} from './condition/ConditionEvent.ts'
import {
    TryDisposedBuffEvent,
    OnBuffHookEvent,
    OnDisposedBuffEvent,
    OnBuffResistEvent,
    type CombatAction
} from '../../event/Events.ts'
import {DestroyReason} from './DestroyReason.ts'
import {UnitModuleBase} from '../UnitModuleBase.ts'
import {BuffBox} from './BuffBox.ts'
import {ReplaceRule} from './ReplaceRule.ts'
import {BuffStatus} from './BuffStatus.ts'
import type {BuffAffectType} from './BuffAffectType.ts'
import type {BuffEffectBase} from './effect/BuffEffectBase.ts'
import {BuffEffect_4_Dot} from './effect/BuffEffect_4_Dot.ts'
import {BuffEffect_10_BuffResist} from './effect/BuffEffect_10_BuffResist.ts'
import {BuffEffect_11_Shield} from './effect/BuffEffect_11_Shield.ts'
import {BuffEffect_64_Stack} from './effect/BuffEffect_64_Stack.ts'
import type {Buff} from './BuffService.ts'

/**
 * 单位独立的增益容器. 按实例 ID 管理, 同一模板可以有多个共存实例.
 */
export class BuffModule extends UnitModuleBase {
    private readonly buffMap = new Map<number, BuffBox>()

    // 原版 Dictionary 删除后优先复用最近腾出的槽位. 护盾按槽位吸收, 计时按实例编号推进.
    // 触发卸载时撤销属性会再次分发事件, 同一容器只能进入一次卸载流程.
    private readonly disposing = new Set<number>()

    private readonly vacant: number[] = []

    /**
     * 初始化单位效果容器.
     */
    override initialize() {
        // 装备, 套装, 饰品和命座先于被动技能挂载.
        for (const item of this.owner.equipment) {
            this.context.nextId()
            const action = {ActionId: 0, SkillId: 0}
            item.runtime = this.context.handlers.createEquipmentEffect(this.owner, item.effect, action)
            if (!item.delay) item.runtime.onHook2Host()
            this.context.combatEventBus.on(new OnBuffHookEvent(this.owner.id, this.owner.id, -item.effect.Id, action))
        }
    }

    /**
     * 逐帧更新效果和移除条件.
     */
    override tick(deltaTime: number) {
        for (const item of this.owner.equipment) {
            if (item.delay && this.context.currentTime >= item.delay) {
                item.delay = 0
                item.runtime?.onHook2Host()
            }
            item.runtime?.tick(deltaTime)
        }
        if (!this.owner.hp) return
        for (const box of [...this.buffMap.values()]) {
            box.tick(deltaTime)
            if (box.isExpired()) this.disposedBuff(box.instanceId, DestroyReason.Remove, box.action)
        }
    }

    /**
     * 事件条件在本次逻辑调用内生效. 由条件触发的新容器从下一事件开始接收.
     */
    dispatch(event: ConditionEvent, action: CombatAction) {
        for (const box of [...this.buffMap.values()]) {
            box.dispatch(event)
            if (box.isExpired()) this.disposedBuff(box.instanceId, DestroyReason.Remove, action)
        }
    }

    /**
     * 释放效果和事件监听.
     */
    override destroy() {
        for (const item of this.owner.equipment) item.runtime?.destroy()
        for (const box of this.buffMap.values()) box.destroy()
        this.buffMap.clear()
        this.vacant.length = 0
    }

    /**
     * 添加增益. 先检查互斥与抵抗, 再按模板的替换规则挂载.
     */
    addBuff(config: Buff, action: CombatAction, create: (slot: number) => BuffBox) {
        const template = config.buff
        const same: BuffBox[] = []
        for (const box of this.buffMap.values()) {
            if (template.Mutes.includes(box.config.id)) return
            if (box.config.id === config.id) same.push(box)
        }
        if (this.getBuffEffectList(BuffEffect_10_BuffResist).some(effect => effect.canResist(template.Purpose))) {
            this.context.combatEventBus.on(new OnBuffResistEvent(this.owner.id, template.Purpose))
            return
        }
        const old = same[0]
        if (old) {
            switch (template.ReplaceRule) {
                case ReplaceRule.IgnoreNew:
                    return
                case ReplaceRule.Update:
                case ReplaceRule.Addon: {
                    old.addon(create(old.slot))
                    return
                }
                case ReplaceRule.Replace:
                    for (const box of same) this.disposedBuff(box.instanceId, DestroyReason.Replace, action)
                    break
                case ReplaceRule.Coexist:
                    break
                default:
                    throw Error('未知增益替换规则 ' + template.ReplaceRule)
            }
        }
        const box = create(this.vacant.pop() ?? this.buffMap.size)
        this.buffMap.set(box.instanceId, box)
        box.onHook2Host()
        return box
    }

    /**
     * 移除增益. 自然到期先停用属性再卸载容器, 替换时先发布移除事件.
     */
    disposedBuff(id: number, reason: DestroyReason, action: CombatAction) {
        if (this.disposing.has(id)) return
        this.disposing.add(id)
        try {
            this.detach(id, reason, action)
        } finally {
            this.disposing.delete(id)
        }
    }

    private detach(id: number, reason: DestroyReason, action: CombatAction) {
        const box = this.buffMap.get(id)
        if (!box) return
        if (!this.context.combatEventBus.try(new TryDisposedBuffEvent(box, reason))) return
        box.action = action
        const expire =
            reason === DestroyReason.Remove && !box.getEffect(BuffEffect_11_Shield) && !box.getEffect(BuffEffect_4_Dot)
        if (expire) box.destroy()
        this.buffMap.delete(id)
        this.vacant.push(box.slot)
        this.context.combatEventBus.on(
            new OnDisposedBuffEvent(box.generatorId, this.owner.id, box.config.id, DestroyReason[reason], action)
        )
        if (!expire) box.destroy()
    }

    /**
     * 获取指定类型的激活 BuffEffect.
     */
    getBuffEffectList<T extends BuffEffectBase>(type: abstract new (...args: never[]) => T): T[] {
        const result: T[] = []
        for (const {runtime} of this.owner.equipment) {
            if (runtime instanceof type && runtime.getBuffStatus() === BuffStatus.Active) result.push(runtime)
        }
        for (const box of [...this.buffMap.values()].sort((a, b) => a.slot - b.slot))
            result.push(...box.getBuffEffectList(type))
        return result
    }

    /**
     * 检查是否拥有指定模板 ID 的激活效果.
     */
    hasActiveEffect(id: number) {
        for (const box of this.buffMap.values()) if (box.hasEffect(id)) return true
        return this.owner.equipment.some(
            item => item.effect.Id === id && item.runtime?.getBuffStatus() === BuffStatus.Active
        )
    }

    /**
     * 检查是否拥有指定战斗影响.
     */
    checkBuffAffect(type: BuffAffectType) {
        for (const {runtime} of this.owner.equipment) if (runtime?.containsAffect(type)) return true
        for (const box of this.buffMap.values()) if (box.containsAffect(type)) return true
        return false
    }

    /**
     * 获取当前增益映射.
     */
    getBuffMap(): ReadonlyMap<number, BuffBox> {
        return this.buffMap
    }

    /**
     * 选敌时已消耗完的印记不再命中, 容器留给下次叠层.
     */
    hasBuff(id: number) {
        for (const box of this.buffMap.values()) {
            if (box.config.id !== id) continue
            const stack = box.getEffect(BuffEffect_64_Stack)
            if (!stack || stack.count > 0) return true
        }
        return false
    }
}

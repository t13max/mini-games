import {BreakupMode} from '../../Enums.ts'
import type {ImpactTemplate, BuffTemplate, BuffEffectTemplate} from '../../../template/Templates.ts'
import type {CombatAction} from '../../event/Events.ts'
import {DestroyReason} from './DestroyReason.ts'
import {OnBuffHookEvent, OnBubbleTipsEvent, OnStackChangedEvent} from '../../event/Events.ts'

import type {BuffEffectBase, BuffEffectHost} from './effect/BuffEffectBase.ts'
import {BuffEffect_65_SkillImpactModifier} from './effect/BuffEffect_65_SkillImpactModifier.ts'
import type {SkillType} from '../skill/SkillType.ts'
import * as BuffFactory from './BuffFactory.ts'
import type {CombatContext} from '../../CombatContext.ts'
import {BuffEffect_4_Dot} from './effect/BuffEffect_4_Dot.ts'
import {BuffEffect_64_Stack} from './effect/BuffEffect_64_Stack.ts'

import {BuffEffect_13_SharedDamage} from './effect/BuffEffect_13_SharedDamage.ts'
import {BuffEffect_23_DamageCeiling} from './effect/BuffEffect_23_DamageCeiling.ts'
import {BuffEffect_62_OverhealShield} from './effect/BuffEffect_62_OverhealShield.ts'
import {BuffBox} from './BuffBox.ts'
import {ShieldEffectBase} from './effect/IShieldEffect.ts'
import {BuffAffectType} from './BuffAffectType.ts'
import * as BuffUtils from './BuffUtils.ts'
import {TipsType} from '../../tips/TipsType.ts'
import type {DamageResult} from '../../damage/DamageResult.ts'
import type {CombatTables, Fighter} from '../../scenario/CombatScenario.ts'

/**
 * 解析限时属性和通用层数. 未接入的触发条件不能按普通属性处理.
 */
export function readBuff(id: number, tables: CombatTables): Buff {
    const buff = tables.BuffTemplate.find(x => x.Id === id)
    if (!buff) throw Error('缺少增益配置: ' + id)
    const templates = buff.Effects.map(key => {
        const effect = tables.BuffEffectTemplate.find(x => x.Id === key)
        if (!effect) throw Error('未支持的增益效果: ' + key)
        return effect
    })
    if (!templates.length) throw Error('增益未配置效果: ' + id)
    return {id, buff, templates}
}

/**
 * 已验证的 Buff 配置与全部效果模板.
 */
export interface Buff {
    /**
     * 增益模板编号.
     */
    id: number

    /**
     * 原始增益配置.
     */
    buff: BuffTemplate

    /**
     * 按原始配置顺序排列的效果模板.
     */
    templates: BuffEffectTemplate[]
}

/**
 * 按原版 EffectMap 合并属性. 品质和减防共用百分比, 层数和满层加成依次发布更新事件.
 */
export class BuffService {
    constructor(
        private readonly getContext: () => CombatContext,
        private readonly nextId: () => number,
        private readonly dealPeriodicDamage: (
            owner: Fighter,
            target: Fighter,
            action: CombatAction,
            base: number,
            damageType: number,
            dotType: number,
            direct: boolean
        ) => void,
        private readonly executeImpact: BuffEffectHost['executeImpact'],
        private readonly onStack?: (buffId: number, count: number) => void
    ) {}

    private moduleFor(target: Fighter) {
        return this.getContext().roster.buffs(target.id)
    }

    /**
     * 增加或消耗指定层数, 并按来源记录层数事件.
     */
    addStack(target: Fighter, stackId: number, amount: number, action: CombatAction) {
        // 装备的层数容器与属性效果是两个独立实例, 按效果模板编号关联.
        const updateStack = (effect: BuffEffect_64_Stack, buffId?: number) => {
            const count = effect.count
            if (amount === 0) effect.consumeAll()
            else effect.modify(amount)
            if (effect.count === count) return false
            if (buffId !== undefined) this.onStack?.(buffId, effect.count)
            const context = this.getContext()
            context.action.begin(action.ActionId, action.SkillId, () =>
                context.combatEventBus.on(
                    new OnStackChangedEvent(
                        target.id,
                        stackId,
                        Math.abs(effect.count - count),
                        effect.count,
                        amount === 0,
                        action.ActionId,
                        action.SkillId
                    )
                )
            )
            return true
        }
        for (const {runtime} of target.equipment) {
            if (runtime instanceof BuffEffect_64_Stack && runtime.template.Id === stackId) {
                updateStack(runtime)
                return
            }
        }
        const effects = this.moduleFor(target).getBuffMap()
        for (const entry of effects.values()) {
            for (const effect of entry.getBuffEffectList(BuffEffect_64_Stack)) {
                if (effect.template.Id === stackId) updateStack(effect, entry.config.id)
            }
        }
    }

    private remove(target: Fighter, entry: BuffBox, action: CombatAction, reason: DestroyReason) {
        this.moduleFor(target).disposedBuff(entry.instanceId, reason, action)
    }

    // 装备与技能共用效果宿主, 技能效果在替换或到期时使用容器当前的行动信息.
    private createHost(
        target: Fighter,
        owner: Fighter,
        getAction: () => CombatAction,
        buffId: number,
        beforeEnergy = true
    ): BuffEffectHost {
        const context = this.getContext()
        const module = this.moduleFor(target)
        return {
            target,
            generator: owner,
            buffId,
            beforeEnergy,
            executeImpact: this.executeImpact,
            get currentTime() {
                return context.currentTime
            },
            get action() {
                return getAction()
            },
            registry: context.buffEffects,
            conditions: context.registry.conditions,
            events: context.combatEventBus,
            stack(templateId) {
                for (const {runtime} of target.equipment) {
                    if (runtime instanceof BuffEffect_64_Stack && runtime.template.Id === templateId)
                        return {count: runtime.count, limit: runtime.template.Param1}
                }
                for (const box of module.getBuffMap().values()) {
                    const stack = box.getEffect(BuffEffect_64_Stack)
                    if (stack?.template.Id === templateId) return {count: stack.count, limit: stack.template.Param1}
                }
                return undefined
            },
            isStunned: () => this.stunned(target),
            damage: (base, type, dot, direct) =>
                this.dealPeriodicDamage(owner, target, getAction(), base, type, dot, direct),
            hasEffect(templateId) {
                if (!target.hp) return false
                return module.hasActiveEffect(templateId)
            },
            modify(attrs, multiplier) {
                if (context.stopped) return
                const current = context.action
                context.roster
                    .attrs(target.id)
                    .modifyEffects(
                        attrs,
                        multiplier,
                        current.active
                            ? {ActionId: current.currentActionId, SkillId: current.currentSkillId}
                            : getAction()
                    )
            }
        }
    }

    /**
     * 在装备持有者上创建独立的常驻效果.
     */
    createEquipmentEffect(unit: Fighter, template: BuffEffectTemplate, action: CombatAction) {
        const runtime = BuffFactory.createBuffEffect(
            template,
            this.createHost(unit, unit, () => action, -template.Id)
        )
        return runtime
    }

    /**
     * 按互斥与替换规则挂载增益, 成功后发布挂载事件.
     */
    apply(owner: Fighter, target: Fighter, config: Buff, action: CombatAction, beforeEnergy = false) {
        const instanceId = this.nextId()
        const module = this.moduleFor(target)
        const box = BuffUtils.hookBuff(module, this.moduleFor(owner), config, action, slot => {
            const created: BuffBox = BuffFactory.createBuffBox(
                instanceId,
                slot,
                config,
                this.createHost(target, owner, () => created.action, config.id, beforeEnergy),
                action,
                beforeEnergy
            )
            return created
        })
        if (!box) return
        this.getContext().combatEventBus.on(new OnBuffHookEvent(owner.id, target.id, config.id, action))
        return module.getBuffMap().get(instanceId)
    }

    /**
     * 按驱散模式排序并移除符合条件的效果.
     */
    breakup(target: Fighter, id: number, action: CombatAction, purpose: number, count: number, mode: BreakupMode) {
        const effects = this.moduleFor(target).getBuffMap()
        const candidates = [...effects.values()].sort((a, b) => a.slot - b.slot)
        // 先按原版顺序洗牌全部容器, 随后过滤不可驱散的效果, 保留随机调用次数.
        if (mode === BreakupMode.Random) {
            for (let i = candidates.length - 1; i > 0; i--) {
                const j = this.getContext().random.next(i + 1)
                const swap = candidates[i]!
                candidates[i] = candidates[j]!
                candidates[j] = swap
            }
        } else if (mode === BreakupMode.InstanceId) candidates.sort((a, b) => a.instanceId - b.instanceId)
        else candidates.sort((a, b) => a.config.buff.Priority - b.config.buff.Priority)
        const removed = candidates
            .filter(({config}) => config.buff.CanBreak && config.buff.Purpose === purpose && (!id || config.id === id))
            .slice(0, count)
        for (const entry of removed) this.remove(target, entry, action, DestroyReason.Breakup)
        return removed
    }

    // 护盾按槽位顺序扣除. 破盾提示立即发出, 容器等下一次更新再卸载.
    /**
     * 按插槽顺序结算护盾吸收与破盾回调.
     */
    absorb(target: Fighter, result: DamageResult, action: CombatAction, onBreak: () => void) {
        const effects = this.moduleFor(target).getBuffMap()
        for (const entry of [...effects.values()].sort((a, b) => a.slot - b.slot)) {
            // 原版分别累计每个护盾的消耗和本次攻击的吸收量, 保持单精度舍入顺序.
            const shield = entry.getEffect(ShieldEffectBase)
            if (!shield || shield.remaining <= 0.001) continue
            const {costDamage: absorbed, remainShield} = result.shieldDamage(shield.remaining)
            shield.cost(absorbed)
            const broken = remainShield <= 0.001
            // 每次破盾都通知目标身上的全部破盾监听器, 在伤害扣血前结算.
            if (broken) onBreak()
            this.getContext().combatEventBus.on(
                new OnBubbleTipsEvent(target.id, broken ? TipsType.ShieldBreak : TipsType.ShieldBlock, action)
            )
            if (!broken) break
        }
        return result.getFinalDamage()
    }

    /**
     * 按减伤效果将伤害分派至承担者.
     */
    shareDamage(
        target: Fighter,
        result: DamageResult,
        action: CombatAction,
        deal: (owner: Fighter, amount: number) => void
    ) {
        const effects = this.moduleFor(target).getBuffMap()
        const shared = new Map<Fighter, number>()
        for (const entry of [...effects.values()].sort((a, b) => a.slot - b.slot)) {
            const owner = entry.host.generator
            const rate = entry.getEffect(BuffEffect_13_SharedDamage)?.getRate()
            if (!rate) continue
            const amount = result.sharedDamage(rate)
            if (amount > 0.001) {
                this.getContext().combatEventBus.on(new OnBubbleTipsEvent(owner.id, TipsType.SharedDamage, action))
                shared.set(owner, amount)
            }
        }
        for (const [owner, amount] of [...shared].sort(([a], [b]) => a.id - b.id)) if (owner.hp) deal(owner, amount)
        return result.getFinalDamage()
    }

    /**
     * 修改符合条件的增益持续时间.
     */
    extend(target: Fighter, purpose: number, duration: number, count = 0) {
        const effects = this.moduleFor(target).getBuffMap()
        let modified = 0
        for (const entry of [...effects.values()].sort(
            (a, b) => a.config.id - b.config.id || a.instanceId - b.instanceId
        )) {
            if (purpose && entry.config.buff.Purpose !== purpose) continue
            if (!entry.timed) continue
            entry.changeDuration(duration)
            if (++modified === count) break
        }
    }

    /**
     * 复制或转移指定增益, 保留其来源与时间进度.
     */
    transfer(
        source: Fighter,
        targets: Fighter[],
        action: CombatAction,
        template: ImpactTemplate,
        shouldRemove: boolean
    ) {
        const effects = this.moduleFor(source).getBuffMap()
        for (const target of targets) {
            if (target === source) continue
            const copied = [...effects.values()]
                .filter(
                    ({config}) =>
                        config.buff.Purpose === template.Param2 &&
                        (!template.Param5 || config.buff.CanBreak) &&
                        (!template.Param4 || config.id === template.Param4)
                )
                .sort((a, b) => a.config.id - b.config.id || a.instanceId - b.instanceId)
                .slice(0, template.Param3 > 0 ? template.Param3 : undefined)
            for (const entry of copied) {
                // 只迁移时间条件, 持续伤害周期和层数仍由新容器初始化.
                const created = this.apply(entry.host.generator, target, entry.config, action)
                if (!created) continue
                entry.migrateTo(created)
                if (shouldRemove) this.remove(source, entry, action, DestroyReason.Transfer)
            }
        }
    }

    /**
     * 将溢出治疗交给对应的护盾效果.
     */
    overheal(target: Fighter, amount: number) {
        const effects = this.moduleFor(target).getBuffMap()
        if (amount <= 0) return
        for (const entry of effects.values()) {
            entry.getEffect(BuffEffect_62_OverhealShield)?.handleHeal(amount)
        }
    }

    /**
     * 查询目标的单次伤害上限.
     */
    damageCeiling(target: Fighter) {
        const effects = this.moduleFor(target).getBuffMap()
        let ceiling = Infinity
        for (const entry of effects.values()) {
            ceiling = Math.min(
                ceiling,
                entry.getEffect(BuffEffect_23_DamageCeiling)?.calcDamageCeiling(target) ?? Infinity
            )
        }
        return ceiling
    }

    // 引爆累计全部持续伤害层数, 清空后仍保留计时器和容器.
    /**
     * 消耗目标身上的持续伤害层数.
     */
    consumeDots(target: Fighter) {
        let count = 0
        const effects = this.moduleFor(target).getBuffMap()
        for (const entry of effects.values()) {
            count += entry.getEffect(BuffEffect_4_Dot)?.consumeStacks() ?? 0
        }
        return count
    }

    /**
     * 判断增益或装备是否对单位施加指定标记.
     */
    checkBuffAffect(target: Fighter, type: BuffAffectType) {
        return this.moduleFor(target).checkBuffAffect(type)
    }

    /**
     * 按生效顺序收集指定类型的效果实例.
     */
    getBuffEffectList<T extends BuffEffectBase>(target: Fighter, type: abstract new (...args: never[]) => T) {
        return this.moduleFor(target).getBuffEffectList(type)
    }

    /**
     * 判断强制暴击和禁止暴击标记.
     */
    hasCriticalEffect(target: Fighter, must: boolean) {
        return this.checkBuffAffect(target, must ? BuffAffectType.CriticalMustBe : BuffAffectType.CriticalMustNotBe)
    }

    /**
     * 判断单位能否继续当前行动.
     */
    stunned(target: Fighter) {
        return this.checkBuffAffect(target, BuffAffectType.SkipAction)
    }

    // 释放前按原版容器槽位顺序叠加修改器. 本次施放新挂载的增益从下一次起生效.
    /**
     * 按生效的技能修改效果替换本次技能的效果列表.
     */
    modifySkillImpacts(target: Fighter, type: SkillType, source: Fighter['impacts']) {
        const boxes = this.moduleFor(target).getBuffMap()
        let isReplaced = false
        let ids: number[] | undefined
        for (const box of [...boxes.values()].sort((a, b) => a.slot - b.slot)) {
            const modifier = box.getEffect(BuffEffect_65_SkillImpactModifier)
            if (!modifier || modifier.template.Param1 !== type) continue
            isReplaced ||= modifier.replacesOriginal
            ids = modifier.modify(type, ids ?? source.map(impact => impact.Id))
        }
        return {impacts: ids ? ids.map(id => target.effect(id)) : source, isReplaced}
    }

    /**
     * 判断目标是否持有指定增益.
     */
    hasBuff(target: Fighter, id: number) {
        return this.moduleFor(target).hasBuff(id)
    }
}

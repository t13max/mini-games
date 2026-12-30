import {DamageMode} from '../damage/Enums.ts'
import {
    OnAttackEffectEvent,
    OnForceDeadEvent,
    OnUnitDeadEvent,
    OnImpactExecutedEvent,
    OnSkillExecutedEvent,
    OnAttributeUpdateEvent,
    type CombatAction,
    OnSkillCastEvent,
    OnSkillReleasedEvent
} from '../event/Events.ts'
import * as UnitFactory from '../unit/UnitFactory.ts'
import {BuffAffectType} from '../unit/buff/BuffAffectType.ts'
import {ConditionKey} from '../unit/buff/condition/ConditionKey.ts'
import {ConditionType} from '../unit/buff/condition/ConditionType.ts'
import {DeathRelation} from '../unit/buff/condition/ConditionEvent.ts'
import {SkillType} from '../unit/skill/SkillType.ts'
import {Constants} from '../Constants.ts'
import {ImpactType} from '../unit/impact/ImpactType.ts'
import {TargetSelectorType} from '../unit/skill/TargetSelectorType.ts'
import {AttrKey} from '../unit/attr/AttrKey.ts'
import {DamageModule} from '../damage/DamageModule.ts'
import {DamageResult} from '../damage/DamageResult.ts'
import {TriggerContext} from '../context/CombatTriggerContext.ts'
import * as CombatModeFactory from '../rule/CombatModeFactory.ts'
import {CombatRuleModule} from '../rule/CombatRuleModule.ts'
import {RandomUtils} from '../../../framework/random/RandomUtils.ts'
import * as TargetSelector from '../roster/TargetSelector.ts'
import {BuffService, readBuff} from '../unit/buff/BuffService.ts'
import {prepareScenario, type CombatTables, type Fighter} from './CombatScenario.ts'
import {ProjectileModule, type ProjectileTracks} from '../projectile/ProjectileModule.ts'
import {GameEventBus} from '../../event/GameEventBus.ts'
import {OnCombatCreatedEvent} from '../../event/Events.ts'
import {SummonModule} from '../summon/SummonModule.ts'
import {ZoneModule} from '../zone/ZoneModule.ts'
import {CombatContext} from '../CombatContext.ts'
import {CombatFactionIds} from '../rule/CombatRuleTypes.ts'
import {createCombatTriggers} from '../event/CombatTriggerDispatcher.ts'
import {createDamageSettlement} from '../damage/DamageSettlement.ts'
import {registerCombatEvents} from '../event/CombatEventBindings.ts'
const f = Math.fround
const DT = f(1 / CombatContext.tickRate)

/**
 * 在全部初始单位准备完毕后, 战斗开始前挂载的外部测试效果.
 */
export interface SetupBuff {
    /**
     * 按单位编号排序后的目标下标.
     */
    TargetUnitIndex: number

    /**
     * 按单位编号排序后的来源下标.
     */
    GeneratorUnitIndex: number

    /**
     * 待挂载的增益模板编号.
     */
    BuffId: number
}

/**
 * 按固定逻辑帧运行独立战斗. 战斗上下文不持有存档, 异常时直接丢弃未完成的结果.
 */
export function runCombat(
    request: unknown,
    tables?: CombatTables,
    tracks?: ProjectileTracks,
    stacks?: Map<number, {buffId: number; count: number}>,
    allocateId?: () => number,
    setupBuffs: readonly SetupBuff[] = []
) {
    const context = createCombatContext(request, tables, tracks, stacks, allocateId, setupBuffs)
    try {
        context.start()
        while (!context.stopped) context.tick(DT)
        return context.result!
    } finally {
        context.stop()
    }
}

/**
 * 创建独立的战斗运行环境, 同步试战与实时战斗共用.
 */
export function createCombatContext(
    request: unknown,
    tables?: CombatTables,
    tracks?: ProjectileTracks,
    stacks?: Map<number, {buffId: number; count: number}>,
    allocateId?: () => number,
    setupBuffs: readonly SetupBuff[] = []
) {
    const {
        units,
        tables: config,
        seed,
        dungeonId,
        maxDuration,
        modeType,
        survivalStageId
    } = prepareScenario(request, tables)
    const random = new RandomUtils(seed)
    // 正式挑战从存档分配编号, 独立试战使用本场局部序列.
    let instanceId = 0
    const nextId = allocateId ?? (() => ++instanceId)
    const combatId = nextId()
    // 战斗, 单位, BuffBox 和弹道共用实例编号, 行动编号单独递增.
    const projectiles = new ProjectileModule(tracks)
    const summons = new SummonModule()
    const zones = new ZoneModule((zone, generator, targets) => {
        const action = {ActionId: zone.actionId, SkillId: zone.skillId}
        execute(generator, targets[0]!, zone.actionId, false, {
            condition: '',
            action,
            impact: generator.effect(zone.impactId),
            value: 0,
            targets
        })
    })

    // 层数只供回放使用, 对应本次修改的效果事件序号, 不增加原版战报字段.
    const buffs = new BuffService(
        () => context,
        nextId,
        (owner, target, action, base, type, dot, direct) => {
            dealDamage(
                owner,
                target,
                action,
                base,
                type,
                dot,
                DamageMode.Normal,
                direct ? new DamageResult(base, false, type) : undefined
            )
        },
        (executor, target, action, id, condition, value, secondaryValue, generatorId, metadata) =>
            execute(executor, target, action.ActionId, false, {
                metadata,
                condition,
                value,
                secondaryValue,
                generatorId,
                action,
                impact: executor.effect(id)
            }),
        (buffId, count) => stacks?.set(context.eventSequence, {buffId, count})
    )

    interface Trigger {
        metadata?: Partial<TriggerContext>

        condition: string

        action: CombatAction

        impact: Fighter['impacts'][number]

        value: number

        generatorId?: number

        secondaryValue?: number

        targets?: Fighter[]
    }

    function attach(
        owner: Fighter,
        target: Fighter,
        buff: Parameters<typeof buffs.apply>[2],
        action: CombatAction,
        beforeEnergy = false
    ) {
        buffs.apply(owner, target, buff, action, beforeEnergy)
    }

    function attribute(
        target: Fighter,
        action: CombatAction,
        key: AttrKey,
        oldValue: number,
        newValue: number,
        notify = true
    ) {
        context.combatEventBus.on(
            new OnAttributeUpdateEvent(target.id, target.id, key, oldValue, newValue, newValue > oldValue, action)
        )
        if (!notify) return
        attributeChanged(target, action, key, oldValue, newValue)
        if (key === AttrKey.Hp || key === AttrKey.HpLimit) checkHpRate(target, action)
    }

    const hasBuff = buffs.hasBuff.bind(buffs)
    const damageModule = new DamageModule(buffs.hasCriticalEffect.bind(buffs))
    function execute(
        unit: Fighter,
        enemy: Fighter,
        actionId: number,
        onHit = false,
        triggered?: Trigger,
        projectileSkill?: number,
        projectileImpacts?: readonly number[]
    ) {
        // 飞行中的普攻不会随施法者切换到大招.
        const ultimate = !onHit && unit.castingUltimate ? unit.ultimate : undefined
        const action = triggered?.action ?? {
            ActionId: actionId,
            SkillId: projectileSkill ?? (ultimate?.skill ?? unit.skill).Id
        }
        const apply = () =>
            context.action.begin(action.ActionId, action.SkillId, () =>
                executeAction(unit, enemy, action, onHit, triggered, projectileImpacts, ultimate)
            )
        if (!triggered) return apply()
        return context.trigger.begin(
            new TriggerContext({
                ...triggered.metadata,
                generatorId: triggered.generatorId ?? unit.id,
                targetIds: triggered.targets?.map(target => target.id) ?? [enemy.id],
                value: triggered.value,
                secondaryValue: triggered.secondaryValue ?? 0,
                skillId: action.SkillId
            }),
            apply
        )
    }

    function executeAction(
        unit: Fighter,
        enemy: Fighter,
        action: CombatAction,
        onHit: boolean,
        triggered: Trigger | undefined,
        projectileImpacts: readonly number[] | undefined,
        ultimate: Fighter['ultimate'],
        passive = false
    ) {
        function attribute(target: Fighter, key: AttrKey, oldValue: number, newValue: number) {
            context.handlers.attribute(target, action, key, oldValue, newValue)
        }
        function energy(target: Fighter, amount = Constants.BASE_ATTACK_ENERGY) {
            context.roster.energy(target.id).addEnergy(amount, action)
        }
        if (!onHit && !triggered && !passive) {
            context.combatEventBus.on(
                new OnSkillReleasedEvent(action.ActionId, unit.id, enemy.id, action.SkillId, unit.recovery)
            )
        }
        function applyImpacts(impacts: Fighter['impacts']) {
            const initialMaxHp = unit.maxHp
            for (const template of impacts) {
                if (
                    !triggered?.targets &&
                    template.Probability &&
                    random.next(Constants.MAX_RATE) >= template.Probability
                )
                    continue
                // 弹道碰撞对象作为原目标, 弹跳等额外选敌仍按配置执行.
                const beforeDeath =
                    triggered?.condition.startsWith(ConditionKey.attackDamage) &&
                    unit.id < enemy.id &&
                    template.Selector === TargetSelectorType.Original
                const direct = (onHit && template.Selector === TargetSelectorType.Original) || beforeDeath
                const targets =
                    triggered?.targets ??
                    (direct ? [enemy] : TargetSelector.select(context, unit, enemy, template, hasBuff))
                const first = targets[0]
                if (!first && template.Impact !== ImpactType.Zone) continue
                const dying = triggered?.condition === ConditionKey.selfDead && template.Impact === ImpactType.Stack
                const receivingHit =
                    triggered?.condition === ConditionKey.received && template.Impact === ImpactType.Energy
                const allowDead = beforeDeath || dying || receivingHit || template.Impact === ImpactType.Respawn
                const execution = {
                    initialMaxHp,
                    context,
                    unit,
                    enemy,
                    action,
                    passive,
                    targets: allowDead ? targets : targets.filter(target => target.hp > 0),
                    buffs,
                    zones,
                    summons,
                    projectiles,
                    damageModule,
                    attribute,
                    energy,
                    attach,
                    trigger,
                    heal,
                    dodge,
                    dealDamage
                }
                const impact = context.impacts.create(template.Key, execution, template)
                context.combatEventBus.on(new OnImpactExecutedEvent(unit.id, first?.id ?? unit.id, template.Id, action))
                if (execution.targets.length || template.Impact === ImpactType.Zone) impact.execute()
            }
        }
        if (passive && unit.passive) return applyImpacts(unit.passive.impacts)
        if (triggered) return applyImpacts([triggered.impact])
        if (ultimate) {
            applyImpacts(buffs.modifySkillImpacts(unit, SkillType.Ultimate, ultimate.impacts).impacts)
            trigger(unit, {type: ConditionType.ActionEnd, skillType: SkillType.Ultimate}, enemy, action)
            return
        }
        if (onHit) return applyImpacts(projectileImpacts?.map(unit.effect) ?? unit.impacts)
        // 弹道自带命中效果. 释放时只执行即时效果, 光剑等替换模式不再发射原弹道.
        const common = buffs.modifySkillImpacts(unit, SkillType.Common, unit.projectile ? [] : unit.impacts)
        if (unit.projectile && !common.isReplaced)
            projectiles.launch(unit.projectile, unit.id, enemy.id, enemy.pos, unit.actionId, unit.skill.Id, unit.pos)
        applyImpacts(common.impacts)
        const skills = context.roster.skills(unit.id)
        skills.onSkillExecuted(SkillType.Common)
        bus.on(new OnAttackEffectEvent(unit.id, action.SkillId, [enemy.id], false, action))
        trigger(unit, {type: ConditionType.ActionEnd, skillType: SkillType.Common}, enemy, action, 0, true)
        context.combatEventBus.on(new OnSkillExecutedEvent(unit.id, SkillType.Common, action))
        trigger(unit, {type: ConditionType.ActionEnd, skillType: SkillType.Common}, enemy, action)
        if (unit.skill.TriggerEvery > 0 && skills.getCommonAttackCount() % unit.skill.TriggerEvery === 0)
            applyImpacts(unit.triggers)
    }

    // 先注册全体初始单位, 再按入场顺序挂载技能, 避免全队被动只覆盖前排.
    const starters = new Map<Fighter, CombatAction>()
    function registerUnit(unit: Fighter) {
        unit.id = nextId()
        context.roster.addUnit(unit)
    }

    function initializeUnit(unit: Fighter, spawned = false) {
        for (const skill of [unit.skill, unit.ultimate?.skill]) {
            if (skill?.StartBuffId)
                attach(unit, unit, readBuff(skill.StartBuffId, config), {ActionId: 0, SkillId: skill.Id}, true)
        }
        context.roster.skills(unit.id).activatePassive()
        context.roster.stateMachine(unit.id).initialize()
        context.roster.notifyUnitAdded(unit, spawned, {ActionId: 0, SkillId: 0})
    }
    const rules = new CombatRuleModule(modeType, CombatModeFactory.createRules(modeType, survivalStageId))
    const context: CombatContext = new CombatContext(
        units,
        config,
        random,
        maxDuration,
        combatId,
        seed,
        dungeonId,
        nextId,
        rules,
        damageModule,
        projectiles,
        summons,
        zones,
        {
            prepare() {
                for (const unit of units) registerUnit(unit)
                for (const unit of units) initializeUnit(unit)
                if (setupBuffs.length) {
                    const ordered = [...units].sort((a, b) => a.id - b.id)
                    for (const setup of setupBuffs) {
                        const target = ordered[setup.TargetUnitIndex]
                        const generator = ordered[setup.GeneratorUnitIndex]
                        if (!target || !generator) throw Error('测试 Buff 的目标或来源序号无效')
                        attach(generator, target, readBuff(setup.BuffId, config), {ActionId: 0, SkillId: 0})
                    }
                }
            },
            start() {
                for (const owner of units)
                    trigger(
                        owner,
                        {type: ConditionType.CombatStarted},
                        owner,
                        starters.get(owner) ?? {ActionId: 0, SkillId: 0}
                    )
            },
            attribute,
            preventDeath: enemy => buffs.checkBuffAffect(enemy, BuffAffectType.Immortal),
            createEquipmentEffect: buffs.createEquipmentEffect.bind(buffs),
            checkBuffAffect: buffs.checkBuffAffect.bind(buffs),
            stunned: buffs.stunned.bind(buffs),
            executeSkill(unit, target, actionId) {
                execute(unit, target, actionId)
                if (!byId.get(unit.targetId)?.hp)
                    context.roster.getUnit(unit.id)?.behavior.decision.acquireTarget(false)
            },
            energyDepleted(unit) {
                attributeChanged(
                    unit,
                    {ActionId: 0, SkillId: 0},
                    AttrKey.Energy,
                    unit.energy + Constants.MAX_ENERGY,
                    unit.energy
                )
            },
            activatePassive(unit) {
                if (unit.passive) {
                    const {skill} = unit.passive
                    const action = {ActionId: context.action.nextId(), SkillId: skill.Id}
                    starters.set(unit, action)
                    const position = {X: 0, Y: 0, Z: 0}
                    context.combatEventBus.on(
                        new OnSkillCastEvent(
                            action.ActionId,
                            unit.id,
                            unit.id,
                            skill.Id,
                            position,
                            position,
                            0,
                            0,
                            skill.AnimationType,
                            skill.AnimationVariant
                        )
                    )
                    context.combatEventBus.on(new OnSkillReleasedEvent(action.ActionId, unit.id, unit.id, skill.Id, 0))
                    executeAction(unit, unit, action, false, undefined, undefined, undefined, true)
                }
            },
            expireSummon(summon) {
                bus.on(new OnForceDeadEvent([summon.id]))
            },
            onProjectileHit(unit, enemy, actionId, skillId, impactIds) {
                execute(unit, enemy, actionId, true, undefined, skillId, impactIds)
            },
            spawnMonster(monster, pos, instanceId) {
                const campIndex = units.filter(unit => unit.faction === CombatFactionIds.Enemy).length + 1
                const unit = UnitFactory.createMonster(monster, pos, instanceId, campIndex, config)
                units.push(unit)
                registerUnit(unit)
                initializeUnit(unit, true)
            }
        }
    )
    const byId = context.roster.byId
    const bus = context.combatEventBus
    const {trigger, attributeChanged, checkHpRate} = createCombatTriggers(context)
    const {heal, dodge, dealDamage, applyDamage} = createDamageSettlement(context, damageModule, buffs, trigger)
    registerCombatEvents(context, trigger, applyDamage, buffs)
    bus.register(OnUnitDeadEvent, ({targetId}) => {
        const source = summons.takeSource(targetId)
        if (source?.owner.hp) {
            trigger(
                source.owner,
                {type: ConditionType.UnitDead, relation: DeathRelation.Summon},
                context.roster.byId.get(targetId)!,
                source.action
            )
        }
    })
    try {
        GameEventBus.inst().on(new OnCombatCreatedEvent(context))
        return context
    } catch (error) {
        context.stop()
        throw error
    }
}

import {TICK_RATE, type ITick} from '../../framework/tick/TickManager.ts'
import {
    type CombatAction,
    OnCombatStartedEvent,
    OnCombatPreparedEvent,
    OnCombatWaveStartedEvent,
    OnCombatFinishedEvent,
    OnUnitPositionSampledEvent
} from './event/Events.ts'
import {RegistryManager} from '../registry/RegistryManager.ts'
import {combatRegistrations} from '../registry/RegistryAttributes.ts'
import {BuffAffectType} from './unit/buff/BuffAffectType.ts'
import {type CombatRuleContext} from './rule/CombatRuleTypes.ts'
import {CombatEventBus} from './event/CombatEventBus.ts'
import {CombatReportModule} from './report/CombatReportModule.ts'
import {AttrKey} from './unit/attr/AttrKey.ts'
import {DamageModule} from './damage/DamageModule.ts'
import {CombatActionContext} from './context/CombatActionContext.ts'
import {CombatTriggerContext} from './context/CombatTriggerContext.ts'
import {CombatRuleModule} from './rule/CombatRuleModule.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import {BuffService} from './unit/buff/BuffService.ts'
import {type CombatTables, type Fighter} from './scenario/CombatScenario.ts'
import {ProjectileModule} from './projectile/ProjectileModule.ts'
import type {RunCombatResp} from '../contracts/CombatContracts.ts'
import {bindCombatNotifications} from './event/CombatNotifications.ts'
import {CombatReport} from './report/CombatReport.ts'
import {type ICombatModule} from './CombatModuleBase.ts'
import {CombatRosterModule} from './roster/CombatRosterModule.ts'
import {DirectCombatNavigation} from './unit/movement/CombatNavigation.ts'
import {SummonModule} from './summon/SummonModule.ts'
import {ZoneModule} from './zone/ZoneModule.ts'

type CombatHandlers = Pick<CombatRuleContext, 'spawnMonster'> & {
    attribute(
        target: Fighter,
        action: CombatAction,
        key: AttrKey,
        oldValue: number,
        newValue: number,
        notify?: boolean
    ): void
    preventDeath(target: Fighter): boolean
    createEquipmentEffect: BuffService['createEquipmentEffect']
    prepare(): void
    start(): void
    checkBuffAffect(unit: Fighter, type: BuffAffectType): boolean
    stunned(unit: Fighter): boolean
    activatePassive(unit: Fighter): void
    executeSkill(unit: Fighter, target: Fighter, actionId: number): void
    energyDepleted(unit: Fighter): void
    expireSummon(unit: Fighter): void
    onProjectileHit(
        owner: Fighter,
        target: Fighter,
        actionId: number,
        skillId: number,
        impactIds: readonly number[]
    ): void
}

/**
 * 单场战斗上下文. 统一管理模块挂载, 固定帧推进与逆序销毁.
 */
export class CombatContext implements CombatRuleContext, ITick {
    /**
     * 本场战斗的事件总线.
     */
    readonly combatEventBus = new CombatEventBus()

    /**
     * 本场战斗的效果注册中心.
     */
    readonly registry: ReturnType<RegistryManager['resolve']>

    /**
     * 当前配置的技能效果工厂.
     */
    get impacts() {
        return this.registry.impacts
    }

    /**
     * 当前战斗的增益效果工厂.
     */
    get buffEffects() {
        return this.registry.buffEffects
    }

    private static readonly POSITION_SAMPLE_INTERVAL = 3

    /**
     * 管理本场单位及其模块.
     */
    readonly roster = new CombatRosterModule()

    /**
     * 当前战斗使用的导航实现.
     */
    readonly navigation = new DirectCombatNavigation()

    private readonly modules: ICombatModule[]

    private attached = 0

    /**
     * 每秒逻辑帧数.
     */
    static readonly tickRate = TICK_RATE

    /**
     * 当前行动及嵌套行动上下文.
     */
    readonly action = new CombatActionContext()

    /**
     * 当前被动效果触发上下文.
     */
    readonly trigger = new CombatTriggerContext()

    private running = false

    private ended = false

    private outcome?: RunCombatResp

    private frame = 0

    private elapsed = 0

    /**
     * 本场通知序号, 不依赖战报是否记录.
     */
    eventSequence = 0

    /**
     * 本场独立记录器.
     */
    readonly report = new CombatReport(this)

    /**
     * 已推进的逻辑帧数.
     */
    get tickCount() {
        return this.frame
    }

    /**
     * 初始快照是否已经准备完毕.
     */
    get prepared() {
        return this.attached === this.modules.length
    }

    /**
     * 战斗是否已经开始.
     */
    get started() {
        return this.running
    }

    /**
     * 战斗是否结束.
     */
    get stopped() {
        return this.ended
    }

    /**
     * 正常结算后保留完整战报.
     */
    get result() {
        return this.outcome
    }

    constructor(
        readonly units: Fighter[],
        readonly tables: CombatTables,
        readonly random: RandomUtils,
        readonly maxDuration: number,
        readonly id: number,
        readonly seed: number,
        readonly dungeonId: number,
        readonly nextId: () => number,
        readonly rules: CombatRuleModule,
        damage: DamageModule,
        projectiles: ProjectileModule,
        summons: SummonModule,
        zones: ZoneModule,
        readonly handlers: CombatHandlers
    ) {
        this.registry = RegistryManager.inst().resolve(tables[combatRegistrations])
        this.modules = [this.roster, damage, projectiles, summons, zones, rules, new CombatReportModule()]
    }

    /**
     * 当前战斗时间, 单位为秒.
     */
    get currentTime() {
        return this.elapsed
    }

    /**
     * 判断当前战斗是否装配了指定模块.
     */
    hasModule<T extends ICombatModule>(type: abstract new (...args: never[]) => T) {
        return this.getModule(type) !== undefined
    }

    /**
     * 按类型获取战斗模块.
     */
    getModule<T extends ICombatModule>(type: abstract new (...args: never[]) => T) {
        return this.modules.find((module): module is T => module instanceof type)
    }

    /**
     * 获取在场的存活单位.
     */
    getUnit(id: number) {
        return this.roster.getUnit(id)?.data
    }

    /**
     * 按阵营关系查询敌人.
     */
    getEnemies(owner: Fighter) {
        return this.roster.getEnemies(owner)
    }

    /**
     * 记录波次开始事件.
     */
    onWaveStarted(wave: number, templateId: number) {
        this.combatEventBus.on(new OnCombatWaveStartedEvent(wave, templateId))
    }

    /**
     * 按波次配置创建怪物.
     */
    readonly spawnMonster: CombatRuleContext['spawnMonster'] = (...args) => this.handlers.spawnMonster(...args)

    /**
     * 初始化战斗模块并生成供表现层加载的初始快照.
     */
    prepare() {
        if (this.attached || this.ended) return
        for (const module of this.modules) {
            module.onAttach(this)
            this.attached++
            module.initialize()
        }
        bindCombatNotifications(this)
        this.handlers.prepare()
        this.combatEventBus.on(new OnCombatPreparedEvent())
    }

    /**
     * 按单位, 弹道, 召唤, 领域, 玩法规则的顺序推进逻辑帧.
     */
    tick(deltaTime: number) {
        if (!this.running || this.ended) return
        this.frame++
        this.elapsed = Math.fround(this.elapsed + deltaTime)
        for (const module of this.modules) module.tick(deltaTime)
        if (this.frame % CombatContext.POSITION_SAMPLE_INTERVAL === 0) this.samplePositions()
        const result = this.rules.evaluateResult()
        if (result) {
            this.combatEventBus.on(new OnCombatFinishedEvent(result))
            this.samplePositions()
            this.outcome = {
                ...result,
                CombatId: this.id,
                Seed: this.seed,
                DungeonId: this.dungeonId,
                ModeType: this.rules.modeType,
                TickCount: this.frame,
                Duration: this.elapsed,
                Report: this.report.toResp(result)
            }
            this.stop()
        }
    }

    private samplePositions() {
        for (const unit of this.units) if (unit.hp > 0) this.combatEventBus.on(new OnUnitPositionSampledEvent(unit))
    }

    /**
     * 允许从下一帧开始推进战斗.
     */
    start() {
        if (this.running || this.ended) return
        this.prepare()
        this.running = true
        this.combatEventBus.on(new OnCombatStartedEvent())
        this.handlers.start()
    }

    /**
     * 逆序释放战斗模块.
     */
    stop() {
        if (this.ended) return
        this.ended = true
        while (this.attached) {
            const module = this.modules[--this.attached]!
            try {
                module.destroy()
            } finally {
                module.onDetach()
            }
        }
        this.combatEventBus.shutdown()
    }
}

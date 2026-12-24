import {UnitState} from './ai/UnitState.ts'
import type {CombatAction} from '../event/Events.ts'
import {AttrModule} from './attr/AttrModule.ts'
import {BuffModule} from './buff/BuffModule.ts'
import {EnergyModule} from './energy/EnergyModule.ts'
import {LifecycleModule} from './lifecycle/LifecycleModule.ts'
import {SkillModule} from './skill/SkillModule.ts'
import {StateMachineModule} from './ai/StateMachineModule.ts'
import {AttrKey} from './attr/AttrKey.ts'
import type {ITick} from '../../../framework/tick/TickManager.ts'
import type {CombatContext} from '../CombatContext.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'
import {BtModule} from './ai/BtModule.ts'
import {MovementModule} from './movement/MovementModule.ts'
import type {IUnitModule} from './UnitModuleBase.ts'

/**
 * 战斗单位接口. 角色数据仅在本场战斗内有效.
 */
export interface ICombatUnit extends ITick {
    /**
     * 战斗上下文.
     */
    readonly context: CombatContext

    /**
     * 模板.
     */
    readonly template: Fighter['template']

    /**
     * 当场属性和技能状态.
     */
    readonly data: Fighter

    /**
     * 所属阵营 ID.
     */
    readonly factionId: number

    /**
     * 使用的 AI 职责类型.
     */
    readonly aiType: number

    /**
     * 唯一编号.
     */
    readonly id: number

    /**
     * 当前目标.
     */
    target: Fighter | undefined

    /**
     * 是否暂停本单位的逻辑更新.
     */
    readonly isPaused: boolean

    /**
     * 判断单位是否装配了指定模块.
     */
    hasModule<T extends IUnitModule>(type: abstract new (...args: never[]) => T): boolean

    /**
     * 卸载模块并释放其监听器.
     */
    removeModule<T extends IUnitModule>(type: abstract new (...args: never[]) => T): void

    /**
     * 单位是否存活.
     */
    isAlive(): boolean

    /**
     * 标记单位死亡, 保留模块用于复活.
     */
    die(): void

    /**
     * 复活时先恢复生命上限, 再由技能设置实际生命值.
     */
    revive(action: CombatAction): void

    /**
     * 暂停本单位逻辑帧.
     */
    pause(): void

    /**
     * 恢复本单位逻辑帧.
     */
    resume(): void

    /**
     * 获取模块.
     */
    getModule<T extends IUnitModule>(type: abstract new (...args: never[]) => T): T

    /**
     * 初始化单位.
     */
    initialize(): void

    /**
     * 销毁单位.
     */
    destroy(): void

    /**
     * 单位是否已阵亡.
     */
    isDead(): boolean

    /**
     * 攻击距离.
     */
    attackRange(): number

    /**
     * 敌人是否在攻击范围内.
     */
    checkEnemyInRange(): boolean
}

/**
 * 战斗单位. 每名角色独立拥有模块和行为树, 复活时保留原有行动进度.
 */
export class CombatUnit implements ICombatUnit {
    private paused = false

    /**
     * 暂停只影响当前单位, 不停止整场战斗.
     */
    get isPaused() {
        return this.paused
    }

    private readonly modules = new Map<Function, IUnitModule>()

    /**
     * 单位的行为树.
     */
    get behavior() {
        return this.getModule(BtModule)
    }

    constructor(readonly context: CombatContext, readonly data: Fighter) {}

    /**
     * 单位模板.
     */
    get template() {
        return this.data.template
    }

    /**
     * 单位阵营.
     */
    get factionId() {
        return this.data.faction
    }

    /**
     * 行为树职责.
     */
    get aiType() {
        return this.data.aiType
    }

    /**
     * 战斗实例编号.
     */
    get id() {
        return this.data.id
    }

    /**
     * 目标已死亡或未锁定时为空.
     */
    get target() {
        return this.context.getUnit(this.data.targetId)
    }

    /**
     * 当前锁定的目标.
     */
    set target(value: Fighter | undefined) {
        this.data.targetId = value?.id ?? 0
    }

    /**
     * 获取已挂载的模块.
     */
    getModule<T extends IUnitModule>(type: abstract new (...args: never[]) => T): T {
        const module = this.modules.get(type)
        if (!(module instanceof type)) throw Error('单位缺少模块 ' + type.name)
        return module
    }

    /**
     * 挂载并初始化单位模块.
     */
    initialize() {
        this.attach(new AttrModule(this.context))
        this.attach(new EnergyModule(this.context))
        this.attach(new LifecycleModule(this.context))
        const movement = this.attach(new MovementModule(this.context))
        const skills = this.attach(new SkillModule(this.context))
        // 被动技能与召唤物的出生事件顺序不同, 在各自完成装配后进入出生状态.
        this.attach(new StateMachineModule(this.context, movement, skills), false)
        this.attach(new BuffModule(this.context))
        this.attach(new BtModule(this.context))
    }

    private attach<T extends IUnitModule>(module: T, initialize = true): T {
        const type = module.constructor
        if (this.modules.has(type)) throw Error('单位模块重复挂载 ' + type.name)
        module.onAttach(this.data)
        this.modules.set(type, module)
        if (initialize) module.initialize()
        return module
    }

    /**
     * 仅推进存活的单位.
     */
    tick(deltaTime: number) {
        if (this.paused || this.isDead()) return
        // 技能和状态机在行为树提交意图后按顺序更新.
        this.getModule(MovementModule).tick(deltaTime)
        const unit = this.data
        this.getModule(BuffModule).tick(deltaTime)
        if (!unit.hp) return

        // 行为树本帧只重新选敌. 待机状态需要等下一帧收到战斗意图.
        const machine = this.getModule(StateMachineModule)
        const acquired = machine.hasDestination || !this.behavior.tick(deltaTime)
        this.getModule(LifecycleModule).tick(deltaTime)
        const skills = machine.skills
        const locked = skills.isActionLocked()
        const born = machine.currentState === UnitState.Born && acquired && !this.context.handlers.stunned(unit)
        if (born) machine.tick(deltaTime)
        skills.tick(deltaTime)
        if (locked) {
            // 复活沿用原目标和技能计时. 重新选敌的这一帧不主动提交战斗意图.
            if (!acquired && machine.currentState !== UnitState.Action) {
                machine.requestCombatIntent()
                if (machine.currentState === UnitState.Chase && !this.context.handlers.stunned(unit))
                    machine.tick(deltaTime)
            }
            if (skills.isActionLocked()) {
                if (this.context.handlers.stunned(unit)) skills.interrupt()
                return
            }
            unit.interrupted = this.context.handlers.stunned(unit)
            if (!unit.interrupted) machine.enterNewState(UnitState.Idle)
            return
        }
        if (born) return
        if (!acquired) machine.requestCombatIntent()
        if (unit.interrupted && machine.currentState === UnitState.Action && !this.context.handlers.stunned(unit)) {
            unit.interrupted = false
            machine.enterNewState(UnitState.Idle)
            return
        }
        machine.tick(deltaTime)
    }

    /**
     * 逆序销毁并移除模块.
     */
    destroy() {
        for (const module of [...this.modules.values()].reverse()) {
            module.destroy()
            module.onDetach()
        }
        this.modules.clear()
    }

    /**
     * 是否阵亡.
     */
    isDead() {
        return this.getModule(AttrModule).isDead()
    }

    /**
     * 当前属性修正后的攻击距离.
     */
    attackRange() {
        return this.data.attributes.get(AttrKey.AttackRange)!
    }

    /**
     * 敌人是否在攻击范围内.
     */
    checkEnemyInRange() {
        return !!this.target && this.getModule(MovementModule).distanceTo(this.target) <= this.attackRange()
    }

    /**
     * 判断单位是否装配了指定模块.
     */
    hasModule<T extends IUnitModule>(type: abstract new (...args: never[]) => T): boolean {
        return this.modules.has(type)
    }

    /**
     * 卸载模块并释放其监听器.
     */
    removeModule<T extends IUnitModule>(type: abstract new (...args: never[]) => T): void {
        const module = this.modules.get(type)
        if (!module) return
        this.modules.delete(type)
        try {
            module.destroy()
        } finally {
            module.onDetach()
        }
    }

    /**
     * 单位是否存活.
     */
    isAlive(): boolean {
        return !this.isDead()
    }

    /**
     * 标记单位死亡, 保留模块用于复活.
     */
    die(): void {
        this.getModule(AttrModule).die()
    }

    /**
     * 复活时先恢复生命上限, 再由技能设置实际生命值.
     */
    revive(action: CombatAction): void {
        this.getModule(AttrModule).revive(action)
    }

    /**
     * 暂停本单位逻辑帧.
     */
    pause(): void {
        this.paused = true
    }

    /**
     * 恢复本单位逻辑帧.
     */
    resume(): void {
        this.paused = false
    }
}

import {CombatFactionIds} from '../../rule/CombatRuleTypes.ts'
import type {Position} from '../../math/CombatVector3.ts'
import {UnitModuleBase} from '../UnitModuleBase.ts'
import type {MovementModule} from '../movement/MovementModule.ts'
import type {SkillModule} from '../skill/SkillModule.ts'
import type {CombatContext} from '../../CombatContext.ts'
import {OnUnitStateChangedEvent} from '../../event/Events.ts'
import {AttrKey} from '../attr/AttrKey.ts'
import {UnitState} from './UnitState.ts'
import type {IUnitState} from './IUnitState.ts'
import {ActionState, BornState, ChaseState, DeadState, FleeState, IdleState, WanderState} from './UnitStates.ts'

/**
 * 接受行为树意图, 管理每个单位独立的状态缓存和切换.
 */
export class StateMachineModule extends UnitModuleBase {
    private destination?: Position

    private hasUltimateRequest = false

    /**
     * 地面指令执行时暂时跳过行为树选敌.
     */
    get hasDestination() {
        return !!this.destination
    }

    /**
     * 行为树持续追击存活目标, 地面指令则清除原目标.
     */
    direct(order: Position | number) {
        this.destination = typeof order === 'number' ? undefined : order
        this.owner.targetId = typeof order === 'number' ? order : 0
        this.hasUltimateRequest = false
    }

    /**
     * 允许在普攻前后摇期间预输入一次大招.
     */
    canRequestUltimate() {
        const target = this.target
        return (
            !this.hasUltimateRequest &&
            !this.destination &&
            !!target &&
            !this.context.handlers.stunned(this.owner) &&
            this.movement.distanceTo(target) <= this.attackRange &&
            this.skills.canUseUltimate()
        )
    }

    /**
     * 记录已通过校验的施法请求.
     */
    requestUltimate() {
        this.hasUltimateRequest = true
    }

    /**
     * 仅在行动状态消费一次手动请求, 实际施法仍校验技能条件.
     */
    shouldUseUltimate() {
        const shouldCast =
            this.hasUltimateRequest ||
            this.owner.faction !== CombatFactionIds.Player ||
            this.context.roster.isAutoUltimate
        this.hasUltimateRequest = false
        return shouldCast && this.skills.canUseUltimate()
    }

    private current?: IUnitState

    private readonly stateCache = new Map<UnitState, IUnitState>()

    /**
     * 单位是否保持空闲.
     */
    keepIdle = false

    constructor(context: CombatContext, readonly movement: MovementModule, readonly skills: SkillModule) {
        super(context)
    }

    /**
     * 当前单位状态.
     */
    get currentState() {
        return this.current?.unitState
    }

    /**
     * 当前存活目标.
     */
    get target() {
        return this.context.getUnit(this.owner.targetId)
    }

    /**
     * 当前攻击范围.
     */
    get attackRange() {
        return this.owner.attributes.get(AttrKey.AttackRange)!
    }

    /**
     * 逃离和徘徊共享本场战斗的确定性随机序列.
     */
    randomDuration() {
        return Math.fround(this.context.random.nextDouble())
    }

    /**
     * 在被动效果完成初始化后进入出生状态.
     */
    override initialize() {
        this.enterNewState(UnitState.Born)
    }

    /**
     * 推进当前状态.
     */
    override tick(deltaTime: number) {
        if (this.context.handlers.stunned(this.owner)) {
            this.movement.stopMove()
            this.skills.interrupt()
            return
        }
        if (this.destination && this.currentState !== UnitState.Born) {
            this.enterNewState(UnitState.Chase)
            this.movement.moveToPoint(this.destination, deltaTime)
            const {X, Z} = this.owner.pos
            if (X === this.destination.X && Z === this.destination.Z) {
                this.destination = undefined
                this.enterNewState(UnitState.Idle)
            }
            return
        }
        this.current?.tick(this, deltaTime)
    }

    /**
     * 接受行为树的战斗意图并选择对应执行状态.
     */
    requestCombatIntent() {
        const target = this.target
        if (!target) return false
        if (this.currentState === UnitState.Action) return true
        this.enterNewState(this.movement.distanceTo(target) <= this.attackRange ? UnitState.Action : UnitState.Chase)
        return true
    }

    /**
     * 复用已缓存的状态对象, 先退出旧状态, 再进入新状态并发布变化事件.
     */
    enterNewState(state: UnitState, action?: {ActionId: number; SkillId: number}) {
        if (this.currentState === state && state !== UnitState.Born && state !== UnitState.Dead) return
        let next = this.stateCache.get(state)
        if (!next) {
            next = this.createNewState(state)
            if (!next) return
            this.stateCache.set(state, next)
        }
        this.current?.exit(this)
        if (state === UnitState.Dead) {
            this.destination = undefined
            this.hasUltimateRequest = false
        }
        this.current = next
        this.owner.state = state
        if (state === UnitState.Born) this.keepIdle = false
        next.enter(this)
        const notify = () => this.context.combatEventBus.on(new OnUnitStateChangedEvent(this.owner.id, state))
        if (action) this.context.action.begin(action.ActionId, action.SkillId, notify)
        else notify()
    }

    private createNewState(state: UnitState): IUnitState | undefined {
        switch (state) {
            case UnitState.Born:
                return new BornState()
            case UnitState.Idle:
                return new IdleState()
            case UnitState.Chase:
                return new ChaseState()
            case UnitState.Action:
                return new ActionState()
            case UnitState.Flee:
                return new FleeState()
            case UnitState.Wander:
                return new WanderState()
            case UnitState.Dead:
                return new DeadState()
        }
    }

    /**
     * 释放单位持有的状态缓存.
     */
    override destroy() {
        this.current = undefined
        this.stateCache.clear()
    }
}

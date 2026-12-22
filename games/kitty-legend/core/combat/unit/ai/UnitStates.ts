import type {IUnitState} from './IUnitState.ts'
import type {StateMachineModule} from './StateMachineModule.ts'
import {UnitState} from './UnitState.ts'
import {SkillType} from '../skill/SkillType.ts'

/**
 * 基础 AI 状态实现, 可被各状态继承.
 */
export abstract class UnitStateBase implements IUnitState {
    protected constructor(readonly unitState: UnitState) {}

    /**
     * 进入状态时执行一次, 可重写.
     */
    enter(_machine: StateMachineModule) {}

    /**
     * 离开状态时执行一次, 可重写.
     */
    exit(_machine: StateMachineModule) {}

    /**
     * 推进当前状态.
     */
    tick(_machine: StateMachineModule, _deltaTime: number) {}
}

/**
 * 出生状态. 出生动画与特效由表现层根据战报播放.
 */
export class BornState extends UnitStateBase {
    constructor() {
        super(UnitState.Born)
    }

    /**
     * 出生完成后立即进入等待状态.
     */
    override tick(machine: StateMachineModule) {
        machine.enterNewState(UnitState.Idle)
    }
}

/**
 * 空闲状态, 等待行为树提交下一次行动意图.
 */
export class IdleState extends UnitStateBase {
    constructor() {
        super(UnitState.Idle)
    }
}

/**
 * 追击状态.
 */
export class ChaseState extends UnitStateBase {
    constructor() {
        super(UnitState.Chase)
    }

    /**
     * 向目标靠近, 进入攻击范围后切换攻击状态.
     */
    override tick(machine: StateMachineModule, deltaTime: number) {
        const target = machine.target
        if (!target) return machine.enterNewState(UnitState.Idle)
        if (machine.movement.distanceTo(target) < machine.attackRange) machine.enterNewState(UnitState.Action)
        else machine.movement.chase(target, deltaTime)
    }
}

/**
 * 行动状态.
 */
export class ActionState extends UnitStateBase {
    constructor() {
        super(UnitState.Action)
    }

    /**
     * 进入攻击动作前停止移动.
     */
    override enter(machine: StateMachineModule) {
        machine.movement.stopMove()
    }

    /**
     * 目标离开攻击范围时回到追击, 否则优先释放大招.
     */
    override tick(machine: StateMachineModule) {
        if (machine.skills.isActionLocked()) return
        const target = machine.target
        if (!target) return machine.enterNewState(UnitState.Idle)
        if (machine.movement.distanceTo(target) > machine.attackRange) return machine.enterNewState(UnitState.Chase)
        if (machine.skills.canUseUltimate() && machine.skills.castSkill(SkillType.Ultimate, target)) return
        machine.skills.castSkill(SkillType.Common, target)
    }
}

/**
 * 逃离状态.
 */
export class FleeState extends UnitStateBase {
    private fleeTime = 0

    private timer = 0

    constructor() {
        super(UnitState.Flee)
    }

    /**
     * 确定本次逃离时间.
     */
    override enter(machine: StateMachineModule) {
        this.fleeTime = Math.fround(machine.randomDuration() * 2 + 2)
        this.timer = 0
    }

    /**
     * 远离敌人, 逃离一定时间后进入休息.
     */
    override tick(machine: StateMachineModule, deltaTime: number) {
        this.timer = Math.fround(this.timer + deltaTime)
        if (machine.target) machine.movement.moveAwayFrom(machine.target, deltaTime)
        if (this.timer >= this.fleeTime) machine.enterNewState(UnitState.Idle)
    }
}

/**
 * 徘徊状态.
 */
export class WanderState extends UnitStateBase {
    private wanderTime = 0

    private timer = 0

    constructor() {
        super(UnitState.Wander)
    }

    /**
     * 确定本次徘徊时间.
     */
    override enter(machine: StateMachineModule) {
        this.wanderTime = machine.randomDuration()
        this.timer = 0
    }

    /**
     * 随机移动, 敌人进入攻击范围时停止徘徊.
     */
    override tick(machine: StateMachineModule, deltaTime: number) {
        this.timer = Math.fround(this.timer + deltaTime)
        machine.movement.randomMove(deltaTime)
        if (machine.target && machine.movement.distanceTo(machine.target) <= machine.attackRange) {
            machine.enterNewState(UnitState.Action)
        } else if (this.timer >= this.wanderTime) {
            machine.movement.stopMove()
            machine.enterNewState(UnitState.Idle)
        }
    }
}

/**
 * 死亡状态.
 */
export class DeadState extends UnitStateBase {
    constructor() {
        super(UnitState.Dead)
    }

    /**
     * 停止行动, 死亡动画由表现层播放.
     */
    override enter(machine: StateMachineModule) {
        machine.keepIdle = true
    }
}

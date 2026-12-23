import type {StateMachineModule} from './StateMachineModule.ts'
import type {UnitState} from './UnitState.ts'

/**
 * 单位状态接口.
 */
export interface IUnitState {
    /**
     * 状态类型.
     */
    readonly unitState: UnitState

    /**
     * 进入状态时执行一次.
     */
    enter(machine: StateMachineModule): void

    /**
     * 离开状态时执行一次.
     */
    exit(machine: StateMachineModule): void

    /**
     * 每帧推进当前状态.
     */
    tick(machine: StateMachineModule, deltaTime: number): void
}

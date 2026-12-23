import type {ITick} from '../../../framework/tick/TickManager.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'
import type {CombatContext} from '../CombatContext.ts'

/**
 * 战斗单位模块接口.
 */
export interface IUnitModule extends ITick {
    /**
     * 所属单位.
     */
    readonly owner: Fighter

    /**
     * 模块挂载时缓存所属单位.
     */
    onAttach(owner: Fighter): void

    /**
     * 初始化模块.
     */
    initialize(): void

    /**
     * 模块从实体移除时清理引用.
     */
    onDetach(): void

    /**
     * 销毁单位模块.
     */
    destroy(): void
}

/**
 * 战斗单位模块基类.
 */
export abstract class UnitModuleBase implements IUnitModule {
    private attached?: Fighter

    constructor(protected readonly context: CombatContext) {}

    /**
     * 所属单位.
     */
    get owner() {
        if (!this.attached) throw Error('单位模块尚未挂载')
        return this.attached
    }

    /**
     * 挂载到单位.
     */
    onAttach(owner: Fighter) {
        if (this.attached) throw Error('单位模块重复挂载')
        this.attached = owner
    }

    /**
     * 从单位移除.
     */
    onDetach() {
        this.attached = undefined
    }

    /**
     * 初始化模块.
     */
    initialize() {}

    /**
     * 推进单位模块.
     */
    abstract tick(deltaTime: number): void

    /**
     * 销毁模块状态.
     */
    destroy() {}
}

import type {ITick} from '../../framework/tick/TickManager.ts'
import type {CombatContext} from './CombatContext.ts'

/**
 * 战斗模块. 每个实例只挂载到一场战斗.
 */
export interface ICombatModule extends ITick {
    /**
     * 战斗上下文.
     */
    readonly context: CombatContext

    /**
     * 模块挂载到战斗时调用.
     */
    onAttach(context: CombatContext): void

    /**
     * 初始化模块.
     */
    initialize(): void

    /**
     * 模块从战斗移除时清理引用.
     */
    onDetach(): void

    /**
     * 销毁模块.
     */
    destroy(): void
}

/**
 * 战斗模块基类.
 */
export abstract class CombatModuleBase implements ICombatModule {
    private attached?: CombatContext

    /**
     * 战斗上下文. 脱离战斗后不允许继续读取.
     */
    get context() {
        if (!this.attached) throw Error('战斗模块尚未挂载')
        return this.attached
    }

    /**
     * 模块挂载时缓存当前战斗.
     */
    onAttach(context: CombatContext) {
        if (this.attached) throw Error('战斗模块重复挂载')
        this.attached = context
    }

    /**
     * 清理所属战斗引用.
     */
    onDetach() {
        this.attached = undefined
    }

    /**
     * 初始化模块.
     */
    initialize() {}

    /**
     * 推进一个逻辑帧.
     */
    abstract tick(deltaTime: number): void

    /**
     * 销毁模块持有的运行状态.
     */
    abstract destroy(): void
}

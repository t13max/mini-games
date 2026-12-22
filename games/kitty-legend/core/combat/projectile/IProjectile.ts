import type {ITick} from '../../service/TickManager.ts'
import type {CombatContext} from '../CombatContext.ts'
import type {Position} from '../math/CombatVector3.ts'
import type {CombatTables} from '../CombatScenario.ts'

/**
 * 弹道配置.
 */
export type ProjectileTemplate = CombatTables['ProjectileTemplate'][number]

/**
 * 弹道状态, 保留原版编号.
 */
export enum ProjectileState {
    /**
     * 已创建.
     */
    Created = 0,

    /**
     * 飞行中.
     */
    Flying = 1,

    /**
     * 命中目标.
     */
    Hitting = 2,

    /**
     * 已销毁.
     */
    Destroyed = 3
}

/**
 * 纯逻辑弹道接口.
 */
export interface IProjectile extends ITick {
    /**
     * 战斗上下文.
     */
    readonly context: CombatContext

    /**
     * 弹道实例 ID.
     */
    readonly id: number

    /**
     * 弹道配置.
     */
    readonly template: ProjectileTemplate

    /**
     * 弹道状态.
     */
    readonly state: ProjectileState

    /**
     * 弹道逻辑位置.
     */
    readonly position: Position

    /**
     * 生成者单位 ID.
     */
    readonly generatorId: number

    /**
     * 所属单位 ID.
     */
    readonly ownerId: number

    /**
     * 目标单位 ID.
     */
    readonly targetId: number

    /**
     * 所属行动 ID.
     */
    readonly actionId: number

    /**
     * 所属技能模板 ID.
     */
    readonly skillId: number

    /**
     * 目标逻辑位置.
     */
    readonly targetPos: Position

    /**
     * 初始化弹道.
     */
    initialize(): void

    /**
     * 销毁弹道.
     */
    destroy(): void
}

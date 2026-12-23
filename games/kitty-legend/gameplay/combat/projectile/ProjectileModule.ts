import {ProjectileType} from '../Enums.ts'
import {OnProjectileLaunchedEvent} from '../event/Events.ts'
import {CombatModuleBase} from '../CombatModuleBase.ts'
import {CombatVector3, type Position} from '../math/CombatVector3.ts'
import type {ProjectileTemplate} from '../../template/Templates.ts'
import {ProjectileState, type IProjectile} from './IProjectile.ts'
import {LinearProjectile} from './LinearProjectile.ts'
import {TrackingProjectile} from './TrackingProjectile.ts'

/**
 * 可选的逐帧回放坐标, 从创建帧开始连续采样, 不改变原版战报格式.
 */
export type ProjectileTracks = Map<number, Position[]>

/**
 * 管理纯逻辑弹道的创建和固定 Tick.
 */
export class ProjectileModule extends CombatModuleBase {
    private readonly projectiles = new Map<number, IProjectile>()

    constructor(private readonly tracks?: ProjectileTracks) {
        super()
    }

    /**
     * 推进全部弹道并清理已经销毁的实例.
     */
    override tick(deltaTime: number) {
        // 取帧开始时的快照, 命中回调中新建的弹道不在本次循环更新.
        for (const projectile of this.ordered()) {
            const flying = projectile.state === ProjectileState.Flying
            projectile.tick(deltaTime)
            if (flying) this.tracks?.get(projectile.id)?.push(projectile.position)
            if (projectile.state === ProjectileState.Destroyed) this.projectiles.delete(projectile.id)
        }
    }

    private ordered() {
        return [...this.projectiles.values()].sort((a, b) => a.id - b.id)
    }

    /**
     * 销毁全部弹道.
     */
    override destroy() {
        for (const projectile of this.ordered()) projectile.destroy()
        this.projectiles.clear()
    }

    /**
     * 创建并加入一个逻辑弹道. 出生被动发生在设置初始站位之前, 此时由调用方传入原点.
     */
    launch(
        template: ProjectileTemplate,
        generatorId: number,
        targetId: number,
        targetPosition: Position,
        actionId: number,
        skillId: number,
        origin = this.context.getUnit(generatorId)!.pos
    ): IProjectile {
        const Type = template.Type === ProjectileType.Tracking ? TrackingProjectile : LinearProjectile
        const projectile = new Type(
            this.context,
            template,
            generatorId,
            targetId,
            targetPosition,
            actionId,
            skillId,
            origin
        )
        projectile.initialize()
        this.projectiles.set(projectile.id, projectile)
        this.tracks?.set(projectile.id, [projectile.position])
        const distance = CombatVector3.subtract(targetPosition, origin).magnitude
        this.context.combatEventBus.on(
            new OnProjectileLaunchedEvent(
                generatorId,
                targetId,
                projectile.id,
                template.Id,
                origin,
                targetPosition,
                Math.fround(template.Speed > 0 ? distance / Math.fround(template.Speed) : template.LifeTime),
                {ActionId: actionId, SkillId: skillId}
            )
        )
        return projectile
    }
}

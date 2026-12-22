import {OnProjectileHitEvent} from '../event/Events.ts'
import type {CombatContext} from '../CombatContext.ts'
import {CombatVector3, type Position} from '../math/CombatVector3.ts'
import type {Fighter} from '../CombatScenario.ts'
import type {ProjectileTemplate} from '../../template/ProjectileTemplate.ts'
import {ProjectileState, type IProjectile} from './IProjectile.ts'

const f = Math.fround

/**
 * 纯逻辑弹道基类.
 */
export abstract class ProjectileBase implements IProjectile {
    /**
     * 弹道实例 ID.
     */
    readonly id: number

    /**
     * 所属单位 ID.
     */
    get ownerId() {
        return this.generatorId
    }

    private status = ProjectileState.Created

    /**
     * 弹道状态.
     */
    get state() {
        return this.status
    }

    private pos: Position

    /**
     * 弹道逻辑位置.
     */
    get position() {
        return this.pos
    }

    protected velocity = new CombatVector3()

    protected remainingTime = 0

    protected traveledDistance = 0

    protected hitCount = 0

    constructor(
        readonly context: CombatContext,
        readonly template: ProjectileTemplate,
        readonly generatorId: number,
        readonly targetId: number,
        readonly targetPos: Position,
        readonly actionId: number,
        readonly skillId: number,
        origin: Position
    ) {
        this.id = context.nextId()
        this.pos = origin
    }

    /**
     * 初始化弹道位置, 方向和寿命.
     */
    initialize() {
        this.velocity = CombatVector3.subtract(this.targetPos, this.pos).normalized.multiply(this.template.Speed)
        this.traveledDistance = this.hitCount = 0
        this.remainingTime = f(this.template.LifeTime)
        this.status = ProjectileState.Created
    }

    /**
     * 推进弹道逻辑. 创建帧只进入飞行状态, 下一帧才更新位置.
     */
    tick(deltaTime: number) {
        if (this.shouldDestroy()) return this.destroy()
        this.remainingTime = f(this.remainingTime - deltaTime)
        if (this.status === ProjectileState.Created) {
            this.onStart()
            this.status = ProjectileState.Flying
        } else if (this.status === ProjectileState.Flying) {
            this.updatePosition(deltaTime)
            // 原版在目标消失或达到最大射程的当帧仍执行最后一次命中检测.
            this.detectionHit()
        }
        this.onTick(deltaTime)
    }

    /**
     * 销毁逻辑弹道.
     */
    destroy() {
        this.status = ProjectileState.Destroyed
    }

    /**
     * 弹道开始飞行时调用.
     */
    protected onStart() {}

    /**
     * 每次弹道更新后调用.
     */
    protected onTick(_deltaTime: number) {}

    /**
     * 弹道命中单位时调用.
     */
    protected onHit(_target: Fighter) {}

    /**
     * 弹道达到最大射程时调用.
     */
    protected onReachMaxRange() {
        this.destroy()
    }

    /**
     * 更新弹道权威逻辑位置.
     */
    protected updatePosition(deltaTime: number) {
        this.advance(this.velocity.multiply(deltaTime))
    }

    protected advance(movement: CombatVector3) {
        this.pos = movement.add(this.pos)
        this.traveledDistance = f(this.traveledDistance + movement.magnitude)
        if (this.traveledDistance >= f(this.template.Range)) this.onReachMaxRange()
    }

    private shouldDestroy() {
        return (
            this.remainingTime <= 0 ||
            this.status === ProjectileState.Destroyed ||
            this.traveledDistance >= f(this.template.Range)
        )
    }

    private detectionHit() {
        const owner = this.context.getUnit(this.ownerId)
        if (!owner) return
        for (const target of this.context.getEnemies(owner)) {
            if (CombatVector3.distanceXZ(this.pos, target.pos) >= f(this.template.Radius)) continue
            this.doHit(owner, target)
            if (this.hitCount >= this.template.Count) this.destroy()
            break
        }
    }

    private doHit(owner: Fighter, target: Fighter) {
        this.context.combatEventBus.on(
            new OnProjectileHitEvent(this.ownerId, target.id, this.id, this.template.Id, this.pos, target.pos, {
                ActionId: this.actionId,
                SkillId: this.skillId
            })
        )
        this.context.handlers.onProjectileHit(owner, target, this.actionId, this.skillId, this.template.Impacts)
        this.hitCount++
        this.onHit(target)
    }
}

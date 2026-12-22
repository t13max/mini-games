import {CombatVector3} from '../math/CombatVector3.ts'
import {ProjectileBase} from './ProjectileBase.ts'

/**
 * 持续追踪目标的逻辑弹道.
 */
export class TrackingProjectile extends ProjectileBase {
    protected override updatePosition(deltaTime: number) {
        const target = this.context.getUnit(this.targetId)
        if (!target) return this.destroy()
        const direction = CombatVector3.subtract(target.pos, this.position).normalized
        this.advance(direction.multiply(this.template.Speed).multiply(deltaTime))
    }
}

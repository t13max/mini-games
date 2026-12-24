import {DisplacementMode} from '../../Enums.ts'
import {AttrKey} from '../attr/AttrKey.ts'
import {CombatVector3, type Position} from '../../math/CombatVector3.ts'
import type {Fighter} from '../../scenario/CombatScenario.ts'
import {UnitModuleBase} from '../UnitModuleBase.ts'

const f = Math.fround

/**
 * 维护单位的权威逻辑位置和移动规则.
 */
export class MovementModule extends UnitModuleBase {
    /**
     * 单位当前逻辑位置.
     */
    get pos() {
        return this.owner.pos
    }

    /**
     * 移动状态由具体移动行为直接推进.
     */
    override tick(_deltaTime: number) {}

    /**
     * 计算与目标在 XZ 平面上的距离.
     */
    distanceTo(target: Fighter) {
        return CombatVector3.distanceXZ(this.pos, target.pos)
    }

    /**
     * 向目标移动.
     */
    moveTowards(target: Fighter, deltaTime: number) {
        this.moveToPoint(target.pos, deltaTime)
    }

    /**
     * 按单位移速和当前导航规则前往地面落点.
     */
    moveToPoint(point: Position, deltaTime: number) {
        const speed = this.owner.attributes.get(AttrKey.MoveSpeed)!
        this.setPosition(this.context.navigation.moveTowards(this.owner.id, this.pos, point, f(speed * deltaTime)))
    }

    /**
     * 远离目标移动.
     */
    moveAwayFrom(target: Fighter, deltaTime: number) {
        const direction = CombatVector3.subtract(this.pos, target.pos).normalized
        this.setPosition(
            direction.multiply(this.owner.attributes.get(AttrKey.MoveSpeed)!).multiply(deltaTime).add(this.pos)
        )
    }

    /**
     * 使用战斗随机源进行随机移动.
     */
    randomMove(deltaTime: number) {
        const random = this.context.random
        const offset = new CombatVector3(f(random.nextDouble()) - 0.5, 0, f(random.nextDouble()) - 0.5).normalized
        this.setPosition(
            offset.multiply(this.owner.attributes.get(AttrKey.MoveSpeed)!).multiply(deltaTime).add(this.pos)
        )
    }

    /**
     * 停止逻辑移动. 直线导航不保留帧间速度.
     */
    stopMove() {}

    /**
     * 追击目标.
     */
    chase(target: Fighter, deltaTime: number) {
        if (this.owner.hp > 0) this.moveTowards(target, deltaTime)
    }

    /**
     * 设置单位权威逻辑位置.
     */
    setPosition(position: Position) {
        this.owner.pos = position
    }

    /**
     * 击退移动目标, 瞬移落在目标身后, 突进最多移动到目标位置.
     */
    displace(target: MovementModule, mode: DisplacementMode, distance: number) {
        const offset = CombatVector3.subtract(target.pos, this.pos)
        if (mode === DisplacementMode.Dash && offset.magnitude <= distance) return this.setPosition(target.pos)
        const origin = mode === DisplacementMode.Dash ? this.pos : target.pos
        const moved = mode === DisplacementMode.Knockback ? target : this
        moved.setPosition(offset.normalized.multiply(mode === DisplacementMode.Teleport ? 0.5 : distance).add(origin))
    }
}

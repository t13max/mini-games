import {CombatVector3, type Position} from '../../math/CombatVector3.ts'

/**
 * 战斗逻辑使用的导航接口.
 */
export interface ICombatNavigation {
    /**
     * 计算单位本帧的下一个逻辑位置.
     */
    moveTowards(unitId: number, current: Position, target: Position, maxDistance: number): Position
}

/**
 * 忽略场景障碍的直线导航.
 */
export class DirectCombatNavigation implements ICombatNavigation {
    /**
     * 沿直线向目标移动.
     */
    moveTowards(_unitId: number, current: Position, target: Position, maxDistance: number) {
        return CombatVector3.moveTowards(current, target, maxDistance)
    }
}

import {AttrKey} from '../attr/AttrKey.ts'
import type {CombatRosterModule} from '../../roster/CombatRosterModule.ts'
import {CombatVector3} from '../../math/CombatVector3.ts'
import type {IBtContext} from '../../../../framework/bt/IBtContext.ts'
import {BtStatus} from '../../../../framework/bt/BtStatus.ts'
import type {Fighter} from '../../scenario/CombatScenario.ts'

/**
 * 移动和行为树共用的 XZ 平面攻击判距, 按单精度计算.
 */
export function distanceTo(unit: Fighter, enemy: Fighter) {
    return CombatVector3.distanceXZ(unit.pos, enemy.pos)
}

/**
 * 战斗单位行为树上下文.
 */
export class CombatBtContext implements IBtContext {
    private readonly blackboard = new Map<string, unknown>()

    /**
     * 当前逻辑帧.
     */
    tick = 0

    /**
     * 本帧是否已提交行动意图, 重新选敌时要等待下一帧.
     */
    requested = false

    constructor(readonly owner: Fighter, private readonly units: CombatRosterModule) {}

    /**
     * 当前锁定的目标. 尚未选敌时为空.
     */
    get target() {
        return this.units.byId.get(this.owner.targetId)
    }

    /**
     * 设置行为树黑板数据.
     */
    set<T>(key: string, value: T) {
        this.blackboard.set(key, value)
    }

    /**
     * 尝试读取行为树黑板数据, 类型不匹配时返回空值.
     */
    tryGet<T>(key: string, isType: (value: unknown) => value is T): T | undefined {
        const value = this.blackboard.get(key)
        return isType(value) ? value : undefined
    }

    /**
     * 目标存活并处于攻击范围内.
     */
    inRange() {
        const target = this.target
        return !!target?.hp && distanceTo(this.owner, target) <= this.owner.attributes.get(AttrKey.AttackRange)!
    }

    /**
     * 相同距离按单位加入顺序取第一个, 防御塔只能锁定射程内的目标.
     */
    acquireTarget(stationary: boolean) {
        this.owner.targetId = this.units.getNearestEnemy(this.owner)?.id ?? 0
        if (stationary && !this.inRange()) this.owner.targetId = 0
        return this.owner.targetId ? BtStatus.Running : BtStatus.Failure
    }

    /**
     * 提交战斗意图. 具体移动或施法由后续状态机消费.
     */
    requestCombatIntent() {
        this.requested = !!this.target?.hp
        return this.requested
    }
}

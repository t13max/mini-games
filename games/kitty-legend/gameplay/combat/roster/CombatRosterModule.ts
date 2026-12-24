import {OnUnitAddedEvent, OnUnitDeadEvent, type CombatAction} from '../event/Events.ts'
import {UnitState} from '../unit/ai/UnitState.ts'
import {AttrModule} from '../unit/attr/AttrModule.ts'
import {BuffModule} from '../unit/buff/BuffModule.ts'
import {EnergyModule} from '../unit/energy/EnergyModule.ts'
import {StateMachineModule} from '../unit/ai/StateMachineModule.ts'
import {SkillModule} from '../unit/skill/SkillModule.ts'
import {CombatModuleBase} from '../CombatModuleBase.ts'
import {CombatUnit} from '../unit/CombatUnit.ts'
import {CombatFactionIds, CombatRelationType, UnitAiType} from '../rule/CombatRuleTypes.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'
import {CombatVector3, type Position} from '../math/CombatVector3.ts'
import {MovementModule} from '../unit/movement/MovementModule.ts'

/**
 * 管理本场战斗单位, 目标选择与范围查询.
 */
export class CombatRosterModule extends CombatModuleBase {
    private isAutomatic = true

    /**
     * 本场己方大招是否自动释放.
     */
    get isAutoUltimate() {
        return this.isAutomatic
    }

    /**
     * 切换实时战斗的己方施法策略.
     */
    setAutoUltimate(isEnabled: boolean) {
        if (!this.context.started || this.context.stopped) return
        this.isAutomatic = isEnabled
    }

    private playerMachine(id: number) {
        const unit = this.getUnit(id)
        if (!this.context.started || this.context.stopped || unit?.factionId !== CombatFactionIds.Player) return
        return unit.getModule(StateMachineModule)
    }

    /**
     * 查询头像是否可提交大招指令.
     */
    canRequestUltimate(id: number) {
        return !this.isAutomatic && !!this.playerMachine(id)?.canRequestUltimate()
    }

    /**
     * 手动大招在下一次可行动时执行.
     */
    requestUltimate(id: number) {
        if (!this.canRequestUltimate(id)) return false
        this.stateMachine(id).requestUltimate()
        return true
    }

    /**
     * 指定移动落点或优先攻击的敌人. 固定防御塔不能移动.
     */
    directUnit(id: number, destination: number | Pick<Position, 'X' | 'Z'>) {
        const machine = this.playerMachine(id)
        if (!machine || machine.owner.aiType === UnitAiType.Tower) return false
        if (typeof destination === 'number') {
            if (!this.getEnemies(machine.owner).some(enemy => enemy.id === destination)) return false
            machine.direct(destination)
        } else {
            const point = new CombatVector3(destination.X, machine.owner.pos.Y, destination.Z)
            if (!Number.isFinite(point.X) || !Number.isFinite(point.Z)) return false
            machine.direct(point)
        }
        return true
    }

    /**
     * 获取状态机, 包含进入死亡状态和等待复活的单位.
     */
    stateMachine(id: number) {
        return this.members.get(id)!.getModule(StateMachineModule)
    }

    /**
     * 获取本单位的技能模块.
     */
    skills(id: number) {
        return this.members.get(id)!.getModule(SkillModule)
    }

    /**
     * 致命伤害完成结算前仍可回能.
     */
    energy(id: number) {
        return this.members.get(id)!.getModule(EnergyModule)
    }

    /**
     * 复活或死亡事件处理期间仍然保留单位持有的增益容器.
     */
    buffs(id: number) {
        const unit = this.members.get(id)
        if (!unit) throw Error('未注册的战斗单位 ' + id)
        return unit.getModule(BuffModule)
    }

    /**
     * 获取已挂载的属性模块.
     */
    attrs(id: number) {
        const unit = this.members.get(id)
        if (!unit) throw Error('未注册的战斗单位 ' + id)
        return unit.getModule(AttrModule)
    }

    private unregisterDeath?: () => void

    private readonly defeated = new Map<number, CombatUnit>()

    /**
     * 已阵亡的单位继续持有模块, 保留到复活或本场战斗结束.
     */
    get deathMap(): ReadonlyMap<number, CombatUnit> {
        return this.defeated
    }

    /**
     * 返回当前在场单位, 不向外暴露可修改的内部索引.
     */
    getUnitMap() {
        return new Map([...this.members].filter(([, unit]) => unit.isAlive()))
    }

    /**
     * 按阵营查询当前在场单位.
     */
    getCampUnitMap(factionId: number) {
        return new Map([...this.getUnitMap()].filter(([, unit]) => unit.factionId === factionId))
    }

    /**
     * 统一接收普通阵亡和召唤物强制死亡.
     */
    override initialize() {
        this.unregisterDeath = this.context.combatEventBus.register(OnUnitDeadEvent, event =>
            this.onUnitDeadEvent(event)
        )
    }

    /**
     * 记录死亡, 保持技能, 增益与装备模块的实例身份.
     */
    onUnitDeadEvent(event: OnUnitDeadEvent) {
        const unit = this.members.get(event.targetId)
        if (!unit) return
        unit.die()
        this.defeated.set(unit.id, unit)
    }

    /**
     * 复活已阵亡的单位, 恢复生命并重新进入出生状态.
     */
    unitRespawn(id: number, action: CombatAction) {
        const unit = this.defeated.get(id)
        if (!unit) return
        this.defeated.delete(id)
        unit.revive(action)
        this.notifyUnitAdded(unit.data, false, action)
        this.stateMachine(id).enterNewState(UnitState.Born, action)
    }

    /**
     * 初始单位, 波次单位, 召唤物和复活单位共用入场事件.
     */
    notifyUnitAdded(data: Fighter, spawned: boolean, action: CombatAction, isSummon = false) {
        if (this.byId.get(data.id) !== data) throw Error('只能通知已经注册的战斗单位')
        this.context.combatEventBus.on(new OnUnitAddedEvent(data, data.faction, spawned, action, isSummon))
    }

    /**
     * 永久离场同时释放模块. 阵亡等待复活的单位仍留在本场战斗中.
     */
    removeUnit(id: number) {
        const unit = this.members.get(id)
        if (!unit) return
        this.defeated.delete(id)
        this.members.delete(id)
        this.byId.delete(id)
        const index = this.context.units.indexOf(unit.data)
        if (index >= 0) this.context.units.splice(index, 1)
        unit.destroy()
    }

    /**
     * 按本场规则判断是否仍有敌方单位.
     */
    existEnemy(unit: Fighter) {
        return this.getEnemies(unit).length > 0
    }

    private readonly members = new Map<number, CombatUnit>()

    /**
     * 全部已注册单位. 已阵亡的单位仍可用于复活和前摇锁定的原始目标查询.
     */
    readonly byId = new Map<number, Fighter>()

    /**
     * 加入单位并挂载其独立模块.
     */
    addUnit(data: Fighter) {
        if (this.members.has(data.id)) throw Error('战斗单位编号重复 ' + data.id)
        const unit = new CombatUnit(this.context, data)
        this.byId.set(data.id, data)
        this.members.set(data.id, unit)
        unit.initialize()
        return unit
    }

    /**
     * 帧开始时固定行动顺序, 本帧复活或加入的单位下一帧才参与更新.
     */
    override tick(deltaTime: number) {
        const living = [...this.members.values()].filter(unit => !unit.isDead()).sort((a, b) => a.id - b.id)
        for (const unit of living) if (this.members.get(unit.id) === unit) unit.tick(deltaTime)
    }

    /**
     * 查询在场单位.
     */
    getUnit(id: number) {
        const unit = this.members.get(id)
        return unit && !unit.isDead() ? unit : undefined
    }

    /**
     * 获取指定单位的移动模块, 包含正在结算死亡事件的单位.
     */
    movement(id: number) {
        return this.members.get(id)!.getModule(MovementModule)
    }

    private livingUnits() {
        return [...this.members.values()].filter(unit => unit.isAlive()).map(unit => unit.data)
    }

    /**
     * 按单位编号稳定排序, 排除阵亡和中立单位.
     */
    getEnemies(unit: Fighter) {
        return this.livingUnits()
            .filter(other => this.context.rules.getRelation(unit.faction, other.faction) === CombatRelationType.Enemy)
            .sort((a, b) => a.id - b.id)
    }

    /**
     * 最近敌人, 相同距离时取编号较小的单位.
     */
    getNearestEnemy(unit: Fighter) {
        let nearest: Fighter | undefined
        let distance = Infinity
        for (const enemy of this.getEnemies(unit)) {
            const current = CombatVector3.distanceXZ(unit.pos, enemy.pos)
            if (current < distance) {
                distance = current
                nearest = enemy
            }
        }
        return nearest
    }

    /**
     * 按阵营关系查找指定半径内的存活单位.
     */
    findUnitsInRange(center: Position, range: number, sourceFactionId: number, relation: CombatRelationType) {
        if (range <= 0) return []
        const f = Math.fround
        const radius = f(range * range)
        return this.livingUnits()
            .filter(unit => {
                if (this.context.rules.getRelation(sourceFactionId, unit.faction) !== relation) return false
                const dx = f(unit.pos.X - center.X),
                    dz = f(unit.pos.Z - center.Z)
                return f(f(dx * dx) + f(dz * dz)) <= radius
            })
            .sort((a, b) => a.id - b.id)
    }

    /**
     * 获取所有存活阵营编号.
     */
    getLivingFactionIds() {
        return [...new Set(this.livingUnits().map(unit => unit.faction))].sort((a, b) => a - b)
    }

    /**
     * 销毁战斗内全部单位.
     */
    override destroy() {
        this.unregisterDeath?.()
        this.defeated.clear()
        for (const unit of this.members.values()) unit.destroy()
        this.members.clear()
        this.byId.clear()
    }
}

import type {CombatAction} from '../event/Events.ts'
import * as UnitFactory from '../unit/UnitFactory.ts'
import {AttrKey} from '../unit/attr/AttrKey.ts'
import {UnitState} from '../unit/ai/UnitState.ts'
import {CombatModuleBase} from '../CombatModuleBase.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'
import type {Position} from '../math/CombatVector3.ts'

const f = Math.fround

/**
 * 管理召唤单位和召唤持续时间.
 */
export class SummonModule extends CombatModuleBase {
    private readonly expireTimes = new Map<number, number>()

    private readonly sources = new Map<number, {owner: Fighter; action: CombatAction}>()

    /**
     * 召唤物提前阵亡也要取消到期事件, 每个实例只触发一次死亡效果.
     */
    takeSource(id: number) {
        const source = this.sources.get(id)
        this.sources.delete(id)
        this.expireTimes.delete(id)
        return source
    }

    /**
     * 清理到期的召唤单位, 没有伤害来源, 不产生扣血事件.
     */
    override tick(_deltaTime: number) {
        for (const [id, expires] of [...this.expireTimes].sort(([a], [b]) => a - b)) {
            if (this.context.currentTime < expires) continue
            const unit = this.context.getUnit(id)
            if (unit?.hp) this.context.handlers.expireSummon(unit)
            this.expireTimes.delete(id)
        }
    }

    /**
     * 创建一个召唤单位并加入召唤者阵营.
     */
    summon(
        generator: Fighter,
        templateId: number,
        position: Position,
        duration: number,
        inheritRate: number,
        action: CombatAction
    ) {
        const context = this.context
        const campIndex = context.units.filter(unit => unit.faction === generator.faction).length + 1
        const summon = UnitFactory.createSummon(generator, templateId, context.nextId(), campIndex, context.tables)
        context.roster.addUnit(summon)
        context.roster.stateMachine(summon.id).enterNewState(UnitState.Born, action)
        summon.pos = position
        if (inheritRate > 0) this.applyInheritedAttributes(generator, summon, inheritRate, action)
        context.units.push(summon)
        this.sources.set(summon.id, {owner: generator, action})
        context.roster.notifyUnitAdded(summon, true, action, true)
        if (duration > 0) this.expireTimes.set(summon.id, f(context.currentTime + duration))
        return summon
    }

    private applyInheritedAttributes(generator: Fighter, summon: Fighter, rate: number, action: CombatAction) {
        const attribute = (AttributeKey: number, OldValue: number, NewValue: number) => {
            this.context.handlers.attribute(summon, action, AttributeKey, OldValue, NewValue, false)
        }
        // 继承施法者此刻的最终属性, 按原版先求差值再加回基础值.
        for (const key of [AttrKey.HpLimit, AttrKey.Attack, AttrKey.Magic, AttrKey.Armor, AttrKey.MagicResist]) {
            const old = summon.attributes.get(key)!
            const desired = f(f(generator.attributes.get(key)! * rate) / 100)
            const current = f(old + f(desired - old))
            summon.base.set(key, current)
            summon.attributes.set(key, current)
            if (Math.abs(current - old) > 0.001) attribute(key, old, current)
        }
        summon.maxHp = summon.attributes.get(AttrKey.HpLimit)!
        attribute(AttrKey.Hp, summon.hp, summon.maxHp)
        summon.hp = summon.maxHp
    }

    /**
     * 清空召唤记录.
     */
    override destroy() {
        this.sources.clear()
        this.expireTimes.clear()
    }
}

import {UnitModuleBase} from '../UnitModuleBase.ts'
import type {CombatAction} from '../../event/Events.ts'
import {Constants} from '../../Constants.ts'
import {AttrKey} from './AttrKey.ts'
import * as AttrUtils from './AttrUtils.ts'

const f = Math.fround

/**
 * 战斗单位属性模块. 基础值和百分比分开累积, 当前生命与能量独立保存.
 */
export class AttrModule extends UnitModuleBase {
    private dead = false

    /**
     * 死亡事件后保留阵亡状态, 直到显式复活.
     */
    die() {
        this.dead = true
    }

    /**
     * 扣血和死亡事件之间也不可作为存活目标.
     */
    isDead() {
        return this.dead || this.owner.hp <= 0
    }

    /**
     * 当前是否可以作为存活目标.
     */
    isAlive() {
        return !this.isDead()
    }

    /**
     * 计算属性最终值.
     */
    static calc(base: ReadonlyMap<AttrKey, number>, rates: ReadonlyMap<AttrKey, number>) {
        const attributes = new Map(base)
        for (const [key, rate] of rates) {
            const attr = key - Constants.PERCENT_OFFSET
            attributes.set(attr, AttrModule.finalValue(base.get(attr) ?? 0, rate))
        }
        return attributes
    }

    private static finalValue(value: number, rate: number) {
        return f(value * f(1 + f(rate / Constants.MAX_RATE)))
    }

    /**
     * 批量装配基础属性后重新计算.
     */
    reCalc() {
        const unit = this.owner
        unit.attributes = AttrModule.calc(unit.base, unit.rates)
        unit.maxHp = unit.attributes.get(AttrKey.HpLimit)!
    }

    /**
     * 读取属性最终值.
     */
    getAttrValue(key: AttrKey, calc = false) {
        if (calc) this.reCalc()
        if (key === AttrKey.Hp) return this.owner.hp
        if (key === AttrKey.Energy) return this.owner.energy
        return this.owner.attributes.get(key) ?? 0
    }

    /**
     * 层数和满层加成按配置顺序逐项发布更新事件.
     */
    modifyEffects(attrs: ReturnType<typeof AttrUtils.parse>, multiplier: number, action: CombatAction) {
        for (const {key, value} of attrs) this.modifyEffectAttribute(key, f(value * multiplier), action)
    }

    /**
     * 修改效果属性. 固定值先叠加到基础属性, 再按当前品质和增益比例重新计算.
     */
    modifyEffectAttribute(key: AttrKey, value: number, action: CombatAction) {
        const unit = this.owner
        const effectKey = AttrUtils.toEffectKey(key)
        const attr = Math.floor(effectKey / 10) * 10
        const old = this.getAttrValue(attr)
        const percent = attr + Constants.PERCENT_OFFSET
        if (effectKey === percent) unit.rates.set(effectKey, f((unit.rates.get(effectKey) ?? 0) + value))
        else unit.base.set(attr, f((unit.base.get(attr) ?? old) + value))
        const current = AttrModule.finalValue(unit.base.get(attr) ?? 0, unit.rates.get(percent) ?? 0)
        unit.attributes.set(attr, current)
        if (attr === AttrKey.HpLimit) unit.maxHp = current
        if (attr === AttrKey.HpLimit && unit.hp > current) this.setCurHp(current, action)
        if (Math.abs(f(current - old)) > 0.001) this.context.handlers.attribute(unit, action, attr, old, current)
    }

    /**
     * 修改当前属性并分发变动事件.
     */
    modifyAttr(key: AttrKey, value: number, add: boolean, action: CombatAction, notify = true) {
        const unit = this.owner
        const old = this.getAttrValue(key)
        let current = f(old + (add ? value : -value))
        if (key === AttrKey.Hp) unit.hp = current = Math.max(0, Math.min(current, unit.maxHp))
        else if (key === AttrKey.Energy) unit.energy = current
        else unit.attributes.set(key, current)
        this.context.handlers.attribute(unit, action, key, old, current, notify)
    }

    /**
     * 按照能量恢复属性增加当前能量.
     */
    addEnergy(value: number, action: CombatAction) {
        const gained = f(value * f(1 + f(this.getAttrValue(AttrKey.EnergyRegen) / Constants.MAX_RATE)))
        this.modifyAttr(AttrKey.Energy, Math.min(Constants.MAX_ENERGY - this.owner.energy, gained), true, action)
    }

    /**
     * 消耗当前能量, 能量不足时返回 false.
     */
    consumeEnergy(value: number, action: CombatAction, notify = true) {
        if (this.owner.energy < value) return false
        this.modifyAttr(AttrKey.Energy, value, false, action, notify)
        return true
    }

    /**
     * 直接设置当前能量, 并限制在有效范围内.
     */
    setEnergy(value: number, action: CombatAction) {
        const target = Math.max(0, Math.min(Constants.MAX_ENERGY, value))
        this.modifyAttr(AttrKey.Energy, f(target - this.owner.energy), true, action)
    }

    /**
     * 扣除生命.
     */
    subHp(value: number, action: CombatAction) {
        this.modifyAttr(AttrKey.Hp, value, false, action)
    }

    /**
     * 恢复生命.
     */
    addHp(value: number, action: CombatAction) {
        this.modifyAttr(AttrKey.Hp, value, true, action)
    }

    /**
     * 直接设置生命.
     */
    setCurHp(value: number, action: CombatAction, notify = true) {
        const old = this.owner.hp
        this.owner.hp = value
        this.context.handlers.attribute(this.owner, action, AttrKey.Hp, old, value, notify)
    }

    /**
     * 复活时恢复全部生命.
     */
    revive(action: CombatAction) {
        this.dead = false
        this.setCurHp(this.owner.maxHp, action)
    }

    /**
     * 属性在修改时即时结算.
     */
    override tick() {}
}

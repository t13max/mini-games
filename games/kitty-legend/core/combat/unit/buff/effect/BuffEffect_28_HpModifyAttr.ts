import {BuffEffectBase} from './BuffEffectBase.ts'

/**
 * 根据损失的生命比例动态修正属性.
 */
export class BuffEffect_28_HpModifyAttr extends BuffEffectBase {
    private applied = 0

    protected override onActive() {
        this.updateAttribute()
    }

    protected override onInactive() {
        this.applyDelta(-this.applied)
        this.applied = 0
    }

    /**
     * 每帧重新计算生命缺失比例.
     */
    override tick() {
        this.updateAttribute()
    }

    private updateAttribute() {
        const unit = this.host.target
        if (unit.maxHp <= 0 || unit.hp <= 0) return
        const next = Math.fround(Math.fround(1 - Math.fround(unit.hp / unit.maxHp)) * this.template.Param1)
        const delta = Math.fround(next - this.applied)
        if (Math.abs(delta) <= 0.001) return
        this.applyDelta(delta)
        this.applied = next
    }

    private applyDelta(value: number) {
        if (value) this.host.modify([{key: this.template.Param2, value}], 1)
    }
}

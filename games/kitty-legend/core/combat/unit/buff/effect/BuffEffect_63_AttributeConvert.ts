import {OnAttributeUpdateEvent} from '../../../event/Events.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
import {Constants} from '../../../Constants.ts'

const f = Math.fround

/**
 * 将指定属性超过阈值的部分转换为另一属性.
 */
export class BuffEffect_63_AttributeConvert extends BuffEffectBase {
    private appliedValue = 0

    private updating = false

    private unregister?: () => void

    protected override onActive() {
        this.unregister = this.host.events.register(OnAttributeUpdateEvent, event => {
            if (!this.updating && event.targetId === this.host.target.id && event.attrKey === this.template.Param1)
                this.refresh()
        })
        this.refresh()
    }

    protected override onInactive() {
        this.unregister?.()
        this.applyValue(0)
    }

    // Param1 为来源属性, Param2 为阈值, Param3 为目标属性, Param4 为转换比例.
    private refresh() {
        const source = this.getAttribute(this.host.target, this.template.Param1)
        const excess = Math.max(0, f(source - this.template.Param2))
        this.applyValue(f(f(excess * this.template.Param4) / Constants.MAX_RATE))
    }

    private applyValue(value: number) {
        const delta = f(value - this.appliedValue)
        if (Math.abs(delta) <= 0.001) return
        this.updating = true
        try {
            this.host.modify([{key: this.template.Param3, value: delta}], 1)
            this.appliedValue = value
        } finally {
            this.updating = false
        }
    }
}

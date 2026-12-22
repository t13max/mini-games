import {OnStackChangedEvent} from '../../../event/Events.ts'
import type {BuffEffectTemplate} from '../../../../template/BuffEffectTemplate.ts'
import {BuffEffectBase, type BuffEffectHost} from './BuffEffectBase.ts'
import {AttrUtils} from '../../attr/AttrUtils.ts'

/**
 * 层数属性投影. Param1 为层数效果模板 ID, Param11 为每层属性, Param12 为满层属性.
 */
export class BuffEffect_66_StackAttribute extends BuffEffectBase {
    private readonly attributesPerStack: ReturnType<typeof AttrUtils.parse>

    private readonly fullAttributes: ReturnType<typeof AttrUtils.parse>

    private appliedCount = 0

    private fullApplied = false

    private unregister?: () => void

    constructor(template: BuffEffectTemplate, host: BuffEffectHost) {
        super(template, host)
        this.attributesPerStack = AttrUtils.parse(template.Param11)
        this.fullAttributes = AttrUtils.parse(template.Param12)
    }

    protected override onActive() {
        this.unregister = this.host.events.register(OnStackChangedEvent, event => {
            if (event.generatorId === this.host.target.id && event.effectTemplateId === this.template.Param1)
                this.refresh()
        })
        this.refresh()
    }

    protected override onInactive() {
        this.unregister?.()
        this.applyCount(0)
        this.applyFull(false)
    }

    private refresh() {
        const stack = this.host.stack(this.template.Param1)
        this.applyCount(stack?.count ?? 0)
        this.applyFull(!!stack && stack.count >= stack.limit)
    }

    private applyCount(count: number) {
        const delta = count - this.appliedCount
        if (!delta) return
        this.host.modify(this.attributesPerStack, delta)
        this.appliedCount = count
    }

    private applyFull(enabled: boolean) {
        if (this.fullApplied === enabled) return
        this.host.modify(this.fullAttributes, enabled ? 1 : -1)
        this.fullApplied = enabled
    }
}

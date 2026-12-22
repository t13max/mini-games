import {OnDeathPreventedEvent} from '../../../event/Events.ts'
import {OnDeathProtectionConsumedEvent} from '../../../event/Events.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
import {BuffAffectType} from '../BuffAffectType.ts'

/**
 * 每次挂载只能抵挡一次死亡.
 */
export class BuffEffect_44_DeathProtection extends BuffEffectBase {
    private used = false

    private unregister?: () => void

    protected override onActive() {
        this.affects.add(BuffAffectType.Immortal)
        this.unregister = this.host.events.register(OnDeathPreventedEvent, event => {
            if (event.generatorId !== this.host.target.id || !this.consume()) return
            this.host.events.on(new OnDeathProtectionConsumedEvent(this.host.target.id, event.action))
        })
    }

    protected override onInactive() {
        this.unregister?.()
        this.unregister = undefined
    }

    /**
     * 触发免死后立即移除本效果的免死标记.
     */
    consume() {
        if (this.used) return false
        this.used = true
        this.affects.delete(BuffAffectType.Immortal)
        return true
    }
}

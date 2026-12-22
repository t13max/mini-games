import {BuffEffectBase} from './BuffEffectBase.ts'
import {AttrKey} from '../../attr/AttrKey.ts'

/**
 * 修改技能冷却缩减属性.
 */
export class BuffEffect_6_Cooldown extends BuffEffectBase {
    private value = 0

    protected override onActive() {
        this.value = this.template.Param1
        this.host.modify([{key: AttrKey.CooldownReductionV, value: this.value}], 1)
    }

    protected override onInactive() {
        this.host.modify([{key: AttrKey.CooldownReductionV, value: this.value}], -1)
    }
}

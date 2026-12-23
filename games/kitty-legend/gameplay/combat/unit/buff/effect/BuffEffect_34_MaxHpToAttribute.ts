import {Constants} from '../../../Constants.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
const f = Math.fround

/**
 * 将最大生命值按比例转换为指定属性.
 */
export class BuffEffect_34_MaxHpToAttribute extends BuffEffectBase {
    private appliedValue = 0

    protected override onActive() {
        this.appliedValue = f(f(this.host.target.maxHp * this.template.Param2) / Constants.MAX_RATE)
        this.host.modify([{key: this.template.Param1, value: this.appliedValue}], 1)
    }

    protected override onInactive() {
        this.host.modify([{key: this.template.Param1, value: this.appliedValue}], -1)
        this.appliedValue = 0
    }
}

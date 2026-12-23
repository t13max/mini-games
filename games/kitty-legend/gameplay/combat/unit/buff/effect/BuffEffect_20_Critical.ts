import {BuffEffectBase} from './BuffEffectBase.ts'
import {BuffAffectType} from '../BuffAffectType.ts'

/**
 * 必定暴击或必不暴击.
 */
export class BuffEffect_20_Critical extends BuffEffectBase {
    protected override onActive() {
        this.affects.add(this.template.Param1 === 0 ? BuffAffectType.CriticalMustBe : BuffAffectType.CriticalMustNotBe)
    }
}

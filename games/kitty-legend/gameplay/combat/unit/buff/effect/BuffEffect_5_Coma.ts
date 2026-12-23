import {BuffEffectBase} from './BuffEffectBase.ts'
import {BuffAffectType} from '../BuffAffectType.ts'

/**
 * 昏迷期间跳过单位行动.
 */
export class BuffEffect_5_Coma extends BuffEffectBase {
    protected override onActive() {
        this.affects.add(BuffAffectType.SkipAction)
    }
}

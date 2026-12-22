import {BuffEffectBase} from './BuffEffectBase.ts'
import {BuffAffectType} from '../BuffAffectType.ts'

/**
 * 忘却, 被动技能无效.
 */
export class BuffEffect_33_Forget extends BuffEffectBase {
    protected override onActive() {
        this.affects.add(BuffAffectType.Forget)
    }

    protected override onInactive() {
        this.affects.delete(BuffAffectType.Forget)
    }
}

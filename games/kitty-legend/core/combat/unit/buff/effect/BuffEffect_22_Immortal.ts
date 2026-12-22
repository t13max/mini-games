import {BuffEffectBase} from './BuffEffectBase.ts'
import {BuffAffectType} from '../BuffAffectType.ts'

/**
 * 不死, 保留 1 点生命.
 */
export class BuffEffect_22_Immortal extends BuffEffectBase {
    protected override onActive() {
        this.affects.add(BuffAffectType.Immortal)
    }

    protected override onInactive() {
        this.affects.delete(BuffAffectType.Immortal)
    }
}

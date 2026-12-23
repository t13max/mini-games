import {BuffEffectBase} from './BuffEffectBase.ts'
import {BuffAffectType} from '../BuffAffectType.ts'

/**
 * 沉默, 只能释放普攻.
 */
export class BuffEffect_14_Silence extends BuffEffectBase {
    protected override onActive() {
        this.affects.add(BuffAffectType.OnlyCommonAttack)
    }

    protected override onInactive() {
        this.affects.delete(BuffAffectType.OnlyCommonAttack)
    }
}

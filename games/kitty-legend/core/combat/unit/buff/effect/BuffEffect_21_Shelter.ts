import {BuffEffectBase} from './BuffEffectBase.ts'
import {BuffAffectType} from '../BuffAffectType.ts'

/**
 * 不受伤害(闪避或无敌).
 */
export class BuffEffect_21_Shelter extends BuffEffectBase {
    protected override onActive() {
        this.affects.add(BuffAffectType.IgnoreAllDamage)
    }

    protected override onInactive() {
        this.affects.delete(BuffAffectType.IgnoreAllDamage)
    }
}

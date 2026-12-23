import {DamageCeilingSource} from '../../../Enums.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
import {Constants} from '../../../Constants.ts'
import type {Fighter} from '../../../scenario/CombatScenario.ts'

/**
 * 限制单次伤害上限.
 */
export class BuffEffect_23_DamageCeiling extends BuffEffectBase {
    /**
     * 依次支持固定值, 持有者属性比例和受保护单位属性比例.
     */
    calcDamageCeiling(protectedUnit: Fighter) {
        const {Param1: type, Param2: value, Param3: key} = this.template
        if (!this.host.target.hp) return Infinity
        if (type === DamageCeilingSource.Fixed) return value
        if (type !== DamageCeilingSource.OwnerAttribute && type !== DamageCeilingSource.ProtectedAttribute)
            return Infinity
        const attr = this.getAttribute(
            type === DamageCeilingSource.OwnerAttribute ? this.host.target : protectedUnit,
            key
        )
        return Math.fround(Math.fround(attr * value) / Constants.MAX_RATE)
    }
}

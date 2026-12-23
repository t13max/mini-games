import {Constants} from '../../../Constants.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
const f = Math.fround

/**
 * 降低受到的普通攻击伤害.
 */
export class BuffEffect_57_CommonDamageReduction extends BuffEffectBase {
    /**
     * 取得普通攻击伤害倍率.
     */
    getMultiplier() {
        return f(1 - f(this.template.Param1 / Constants.MAX_RATE))
    }
}

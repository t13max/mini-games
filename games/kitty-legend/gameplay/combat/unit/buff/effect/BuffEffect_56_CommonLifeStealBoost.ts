import {Constants} from '../../../Constants.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
const f = Math.fround

/**
 * 提高普通攻击产生的吸血.
 */
export class BuffEffect_56_CommonLifeStealBoost extends BuffEffectBase {
    /**
     * 取得普通攻击吸血倍率.
     */
    getMultiplier() {
        return f(1 + f(this.template.Param1 / Constants.MAX_RATE))
    }
}

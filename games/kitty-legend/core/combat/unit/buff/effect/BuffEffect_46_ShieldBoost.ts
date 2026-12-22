import {Constants} from '../../../Constants.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
const f = Math.fround

/**
 * 提高所属单位获得的护盾值.
 */
export class BuffEffect_46_ShieldBoost extends BuffEffectBase {
    /**
     * 取得护盾倍率.
     */
    getMultiplier() {
        return f(1 + f(this.template.Param1 / Constants.MAX_RATE))
    }
}

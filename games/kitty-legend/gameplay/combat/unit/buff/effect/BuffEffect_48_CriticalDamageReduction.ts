import type {DamageResult} from '../../../damage/DamageResult.ts'
import {Constants} from '../../../Constants.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
const f = Math.fround

/**
 * 降低所属单位受到的暴击伤害.
 */
export class BuffEffect_48_CriticalDamageReduction extends BuffEffectBase {
    /**
     * 取得本次伤害倍率.
     */
    getMultiplier(result: DamageResult) {
        if (!result.critical) return 1
        return f(1 - f(this.template.Param1 / Constants.MAX_RATE))
    }
}

import * as BuffEffectCombatUtils from './BuffEffectCombatUtils.ts'
import type {Fighter} from '../../../scenario/CombatScenario.ts'
import {Constants} from '../../../Constants.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
const f = Math.fround

/**
 * 对低生命值目标提高伤害.
 */
export class BuffEffect_42_LowHpDamageBoost extends BuffEffectBase {
    /**
     * 取得针对目标的伤害倍率.
     */
    getMultiplier(target: Fighter) {
        if (BuffEffectCombatUtils.getHpRate(target) >= this.template.Param1) return 1
        return f(1 + f(this.template.Param2 / Constants.MAX_RATE))
    }
}

import {Constants} from '../../../Constants.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
const f = Math.fround

/**
 * 降低受到的非普通攻击伤害.
 */
export class BuffEffect_58_SkillDamageReduction extends BuffEffectBase {
    /**
     * 取得技能伤害倍率.
     */
    getMultiplier() {
        return f(1 - f(this.template.Param1 / Constants.MAX_RATE))
    }
}

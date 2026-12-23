import * as BuffEffectCombatUtils from './BuffEffectCombatUtils.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'

/**
 * 由施加者按比例分摊伤害.
 */
export class BuffEffect_13_SharedDamage extends BuffEffectBase {
    /**
     * 施加者生命比例低于或等于保护阈值时不参与分摊.
     */
    getRate() {
        const unit = this.host.generator
        if (this.template.Param3 > 0 && (!unit.hp || BuffEffectCombatUtils.getHpRate(unit) <= this.template.Param3))
            return 0
        return this.template.Param1
    }
}

import {Constants} from '../../../Constants.ts'
import {ShieldEffectBase} from './IShieldEffect.ts'

const f = Math.fround

/**
 * 溢出治疗转化为护盾, 消耗完毕后仍可继续积累.
 */
export class BuffEffect_62_OverhealShield extends ShieldEffectBase {
    private reserve = 0

    /**
     * 当前可吸收伤害.
     */
    get remaining() {
        return this.reserve
    }

    /**
     * 按生命上限限制溢出护盾总量.
     */
    handleHeal(overheal: number) {
        if (overheal <= 0 || this.host.target.hp <= 0) return
        const limit = f(f(this.host.target.maxHp * this.template.Param2) / Constants.MAX_RATE)
        this.reserve = Math.min(limit, f(this.reserve + f(f(overheal * this.template.Param1) / Constants.MAX_RATE)))
    }

    /**
     * 消耗当前护盾.
     */
    override cost(value: number) {
        this.reserve = Math.max(0, f(this.reserve - value))
    }

    protected override onInactive() {
        this.reserve = 0
    }
}

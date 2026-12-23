import {DotScaling} from '../../../Enums.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
import {AttrKey} from '../../attr/AttrKey.ts'
import {Constants} from '../../../Constants.ts'

const f = Math.fround

/**
 * 可叠层的持续伤害效果.
 */
export class BuffEffect_4_Dot extends BuffEffectBase {
    private timer = 0

    private stacks = 1

    /**
     * 当前层数.
     */
    get overlay() {
        return this.stacks
    }

    /**
     * 推进生命周期并按配置间隔造成伤害.
     */
    override tick(deltaTime: number) {
        this.timer = f(this.timer + deltaTime)
        const interval = Math.max(Constants.TICK_INTERVAL, f(this.template.Param3 / 100))
        while (this.timer >= interval) {
            this.timer = f(this.timer - interval)
            this.dealPeriodicDamage()
        }
    }

    /**
     * 追加时保留周期, 层数不超过模板上限.
     */
    protected override onAddon() {
        this.stacks = Math.min(Math.max(1, this.template.Param4), this.stacks + 1)
    }

    /**
     * 清除并返回当前层数.
     */
    consumeStacks() {
        const value = this.stacks
        this.stacks = 0
        return value
    }

    private dealPeriodicDamage() {
        const {generator, target} = this.host
        if (!generator.hp || !target.hp || !this.stacks) return
        const {Param1: rate, Param2: type, Param5: mode, Param6: doubleControl, Param7: dot} = this.template
        if (mode === DotScaling.MaxHpPercent || mode === DotScaling.MaxHpPerMille) {
            const multiplier = doubleControl && this.host.isStunned() ? 2 : 1
            const divisor = mode === DotScaling.MaxHpPerMille ? Constants.PER_MILLE : Constants.MAX_RATE
            this.host.damage(f(f(f(f(target.maxHp * rate) * this.stacks) / divisor) * multiplier), type, dot, true)
        } else {
            const scaling = mode === DotScaling.Magic ? AttrKey.Magic : AttrKey.Attack
            this.host.damage(
                f(f(this.getAttribute(generator, scaling) * f(rate * this.stacks)) / Constants.MAX_RATE),
                type,
                dot,
                false
            )
        }
    }
}

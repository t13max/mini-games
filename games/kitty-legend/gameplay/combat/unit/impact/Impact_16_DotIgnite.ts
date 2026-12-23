import {DamageMode} from '../../damage/Enums.ts'
import {ImpactBase} from './ImpactBase.ts'
import {Constants} from '../../Constants.ts'

const f = Math.fround

/**
 * 引爆目标身上的 DoT 层数
 */
export class Impact_16_DotIgnite extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {unit, action, targets, buffs, dealDamage} = this.execution
        const template = this.template
        for (const target of targets) {
            const layers = buffs.consumeDots(target)
            if (layers)
                dealDamage(
                    unit,
                    target,
                    action,
                    f(f(f(target.maxHp * layers) * template.Param1) / Constants.MAX_RATE),
                    template.Param2,
                    0,
                    DamageMode.Ignite
                )
        }
    }
}

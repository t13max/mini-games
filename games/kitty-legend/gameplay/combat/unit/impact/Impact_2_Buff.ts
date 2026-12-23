import {ImpactBase} from './ImpactBase.ts'
import {BuffPurpose} from '../buff/BuffPurpose.ts'
import {readBuff} from '../buff/BuffService.ts'
import {AttrKey} from '../attr/AttrKey.ts'
import {Constants} from '../../Constants.ts'

/**
 * 挂buff
 */
export class Impact_2_Buff extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {unit, context, action, targets, attach} = this.execution
        const template = this.template
        const buff = readBuff(template.Param1, context.tables)
        for (const target of targets) {
            const config = buff
            if (config.buff.Purpose === BuffPurpose.Bad) {
                // 减益即使命中率为 100%, 仍需消耗一次随机数.
                const chance = Math.max(
                    5,
                    Math.min(
                        Constants.MAX_RATE,
                        Constants.MAX_RATE +
                            unit.attributes.get(AttrKey.EffectHit)! -
                            target.attributes.get(AttrKey.EffectResist)!
                    )
                )
                if (context.random.next(Constants.MAX_RATE) >= chance) continue
            }
            attach(unit, target, config, action, this.execution.passive && unit === target)
        }
    }
}

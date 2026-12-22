import {BuffPurpose} from './BuffPurpose.ts'
import type {BuffModule} from './BuffModule.ts'
import type {BuffBox} from './BuffBox.ts'
import type {Buff} from './BuffService.ts'
import type {CombatAction} from '../../event/Events.ts'
import {BuffEffect_60_ControlDurationUp} from './effect/BuffEffect_60_ControlDurationUp.ts'
import {BuffEffect_61_ControlDurationDown} from './effect/BuffEffect_61_ControlDurationDown.ts'

/**
 * 增益挂载和时间修正.
 */
export class BuffUtils {
    /**
     * 创建并挂载指定 Buff, 返回实际创建的 BuffBox.
     */
    static hookBuff(
        target: BuffModule,
        generator: BuffModule,
        config: Buff,
        action: CombatAction,
        create: (slot: number) => BuffBox
    ) {
        return target.addBuff(config, action, slot => {
            const box = create(slot)
            if (config.buff.Purpose === BuffPurpose.Bad) {
                let rate = 0
                for (const effect of generator.getBuffEffectList(BuffEffect_60_ControlDurationUp))
                    rate += effect.getRate()
                for (const effect of target.getBuffEffectList(BuffEffect_61_ControlDurationDown))
                    rate -= effect.getRate()
                if (Math.abs(rate) > 0.001) box.increaseDuration(Math.max(-90, rate))
            }
            return box
        })
    }
}

import {OnBuffBreakupEvent} from '../../event/Events.ts'
import {ImpactBase} from './ImpactBase.ts'

/**
 * 驱散buff
 * 创建驱散效果. Param4 可选指定 BuffTemplate ID.
 * 按确定顺序驱散符合条件的 Buff.
 */
export class Impact_3_Breakup extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {context, unit, action, targets, buffs} = this.execution
        const template = this.template
        for (const target of targets) {
            const removed = buffs.breakup(
                target,
                template.Param4,
                action,
                template.Param2,
                template.Param3,
                template.Param1
            )
            if (removed.length) context.combatEventBus.on(new OnBuffBreakupEvent(unit.id, target.id, removed, action))
        }
    }
}

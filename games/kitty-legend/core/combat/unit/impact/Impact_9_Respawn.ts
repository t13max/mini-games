import {OnUnitRespawnEvent} from '../../event/Events.ts'
import {ImpactBase} from './ImpactBase.ts'
import {ConditionType} from '../buff/condition/ConditionType.ts'

const f = Math.fround

/**
 * 复活
 */
export class Impact_9_Respawn extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {context, action, targets, trigger} = this.execution
        const template = this.template
        for (const target of targets) {
            // 原版先按生命上限复活, 进入出生状态后再按配置重设当前生命.
            const attrs = context.roster.attrs(target.id)
            context.roster.unitRespawn(target.id, action)
            attrs.setCurHp(f(target.maxHp * f(template.Param1 / 100)), action)
            context.combatEventBus.on(new OnUnitRespawnEvent(target.id, action))
            trigger(target, {type: ConditionType.Respawned}, target, action)
        }
    }
}

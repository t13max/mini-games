import type {ITick} from '../../../../framework/tick/TickManager.ts'
import type {CombatContext} from '../../CombatContext.ts'
import type {Fighter} from '../../scenario/CombatScenario.ts'
import type {SkillInterruptReason} from './SkillInterruptReason.ts'
import type {SkillState} from './SkillState.ts'

/**
 * 技能接口.
 */
export interface IUnitSkill extends ITick {
    /**
     * 战斗上下文.
     */
    readonly context: CombatContext

    /**
     * 技能拥有者.
     */
    readonly owner: Fighter

    /**
     * 技能模板.
     */
    readonly template: Fighter['skill']

    /**
     * 技能状态.
     */
    readonly skillState: SkillState

    /**
     * 对指定目标释放技能.
     */
    cast(target: Fighter): void

    /**
     * 打断技能.
     */
    interrupt(reason: SkillInterruptReason): void
}

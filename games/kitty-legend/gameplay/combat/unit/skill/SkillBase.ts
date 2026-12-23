import type {CombatContext} from '../../CombatContext.ts'
import type {Fighter} from '../../scenario/CombatScenario.ts'
import type {IUnitSkill} from './IUnitSkill.ts'
import {SkillState} from './SkillState.ts'
import type {SkillInterruptReason} from './SkillInterruptReason.ts'

/**
 * 单位技能基类, 每个技能独立维护冷却和施法状态.
 */
export abstract class SkillBase implements IUnitSkill {
    protected state = SkillState.Ready

    protected timer = 0

    constructor(
        readonly context: CombatContext,
        readonly owner: Fighter,
        readonly template: Fighter['skill']
    ) {}

    /**
     * 技能当前状态.
     */
    get skillState() {
        return this.state
    }

    /**
     * 对指定目标释放技能.
     */
    abstract cast(target: Fighter): void

    /**
     * 打断技能.
     */
    abstract interrupt(reason: SkillInterruptReason): void

    /**
     * 推进冷却时间.
     */
    tick(deltaTime: number) {
        if (this.state !== SkillState.Cooldown) return
        this.timer = Math.fround(this.timer - deltaTime)
        if (this.timer <= 0) this.state = SkillState.Ready
    }
}

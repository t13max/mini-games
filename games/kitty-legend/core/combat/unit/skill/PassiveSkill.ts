import {SkillBase} from './SkillBase.ts'
import type {SkillInterruptReason} from './SkillInterruptReason.ts'

/**
 * 被动技能.
 */
export class PassiveSkill extends SkillBase {
    /**
     * 激活被动技能并对自身执行初始效果.
     */
    override cast() {
        this.context.handlers.activatePassive(this.owner)
    }

    /**
     * 被动技能不可被主动打断.
     */
    override interrupt(_reason: SkillInterruptReason) {}
}

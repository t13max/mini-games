import type {CombatContext} from '../../CombatContext.ts'
import type {Fighter} from '../../scenario/CombatScenario.ts'
import {SkillType} from './SkillType.ts'
import type {IUnitSkill} from './IUnitSkill.ts'
import {PassiveSkill} from './PassiveSkill.ts'
import {ActiveSkill} from './ActiveSkill.ts'

/**
 * 被动技能创建为 PassiveSkill, 其他技能使用统一的主动技能流程.
 */
export function createSkill(context: CombatContext, owner: Fighter, template: Fighter['skill']): IUnitSkill {
    return template.Type === SkillType.Passive
        ? new PassiveSkill(context, owner, template)
        : new ActiveSkill(context, owner, template)
}

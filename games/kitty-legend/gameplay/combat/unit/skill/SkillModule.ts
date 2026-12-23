import {BuffAffectType} from '../buff/BuffAffectType.ts'
import {UnitModuleBase} from '../UnitModuleBase.ts'
import {Constants} from '../../Constants.ts'
import type {Fighter} from '../../scenario/CombatScenario.ts'
import type {IUnitSkill} from './IUnitSkill.ts'
import {SkillType} from './SkillType.ts'
import * as SkillFactory from './SkillFactory.ts'
import {SkillInterruptReason} from './SkillInterruptReason.ts'
import {SkillState} from './SkillState.ts'

/**
 * 管理本单位已解锁的技能与当前行动.
 */
export class SkillModule extends UnitModuleBase {
    private readonly skillMap = new Map<SkillType, IUnitSkill>()

    private active?: IUnitSkill

    private commonAttackCount = 0

    /**
     * 当前占用行动的技能.
     */
    get currentSkill() {
        return this.active
    }

    /**
     * 按单位解锁阶段装配技能.
     */
    override initialize() {
        for (const template of [this.owner.skill, this.owner.ultimate?.skill, this.owner.passive?.skill]) {
            if (template) this.skillMap.set(template.Type, SkillFactory.createSkill(this.context, this.owner, template))
        }
    }

    /**
     * 普攻与大招的冷却独立推进.
     */
    override tick(deltaTime: number) {
        for (const skill of this.skillMap.values()) skill.tick(deltaTime)
        if (!this.isActionLocked()) this.active = undefined
    }

    /**
     * 卸载单位技能.
     */
    override destroy() {
        this.skillMap.clear()
        this.active = undefined
    }

    /**
     * 装备生效后, 出生之前激活被动.
     */
    activatePassive() {
        this.skillMap.get(SkillType.Passive)?.cast(this.owner)
    }

    /**
     * 检查技能是否可用并向目标施放.
     */
    castSkill(type: SkillType, target: Fighter) {
        if (!this.canCastSkill() || type === SkillType.Passive) return false
        const skill = this.skillMap.get(type)
        if (!skill || skill.skillState !== SkillState.Ready) return false
        if (type === SkillType.Ultimate && !this.canUseUltimate()) return false
        skill.cast(target)
        this.active = skill
        return true
    }

    /**
     * 返回当前是否满足大招释放条件.
     */
    canUseUltimate() {
        return (
            this.skillMap.get(SkillType.Ultimate)?.skillState === SkillState.Ready &&
            !this.context.handlers.checkBuffAffect(this.owner, BuffAffectType.OnlyCommonAttack) &&
            this.owner.energy >= Constants.MAX_ENERGY
        )
    }

    /**
     * 记录普通攻击次数.
     */
    onSkillExecuted(type: SkillType) {
        if (type === SkillType.Common) this.commonAttackCount++
    }

    /**
     * 取得本场战斗已经完成的普通攻击次数.
     */
    getCommonAttackCount() {
        return this.commonAttackCount
    }

    /**
     * 中断当前技能.
     */
    interrupt(reason = SkillInterruptReason.Control) {
        this.active?.interrupt(reason)
        if (!this.isActionLocked()) this.active = undefined
    }

    /**
     * 检查能否释放技能.
     */
    canCastSkill() {
        return !this.isActionLocked()
    }

    /**
     * 是否正在施法.
     */
    isCasting() {
        return this.active?.skillState === SkillState.Casting
    }

    /**
     * 返回当前单位是否处于技能前摇或僵直后摇.
     */
    isActionLocked() {
        return this.isCasting() || this.active?.skillState === SkillState.Recovery
    }
}

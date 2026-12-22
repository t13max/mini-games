import {SkillType} from '../../skill/SkillType.ts'
import type {DamageResult} from '../../../damage/DamageResult.ts'
import {BuffEffectBase} from './BuffEffectBase.ts'
const f = Math.fround

/**
 * 按冷却抵消一次非普通攻击伤害.
 */
export class BuffEffect_50_SkillBlock extends BuffEffectBase {
    private cooldown = 0

    /**
     * 推进技能抵消冷却.
     */
    override tick(deltaTime: number) {
        super.tick(deltaTime)
        this.cooldown = Math.max(0, f(this.cooldown - deltaTime))
    }

    /**
     * 尝试抵消本次伤害.
     */
    tryBlock(result: DamageResult) {
        if (result.skillType === SkillType.Common || this.cooldown > 0) return false
        this.cooldown = this.template.Param1
        return true
    }
}

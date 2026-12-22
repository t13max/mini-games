import {SkillType} from '../unit/skill/SkillType.ts'
import {DamageType} from './Enums.ts'

const f = Math.fround

/**
 * 单次伤害的结算数据.
 */
export class DamageResult {

    private sharedRate = 0

    private shield = 0

    constructor(
        readonly damage: number,
        readonly critical: boolean,
        readonly damageType = DamageType.Physical,
        readonly missed = false,
        readonly skillType = SkillType.Common,
        readonly execution = false
    ) {}

    /**
     * 返回伤害是否能够继续结算.
     */
    isValid() {
        return this.getFinalDamage() > 0
    }

    /**
     * 记录被其他单位分摊的伤害并返回分摊值.
     */
    sharedDamage(sharedRate: number) {
        const validRate = Math.max(0, Math.min(f(100 - this.sharedRate), sharedRate))
        this.sharedRate = f(this.sharedRate + validRate)
        return f(f(this.damage * validRate) / 100)
    }

    /**
     * 取得扣除分摊和护盾后的最终伤害.
     */
    getFinalDamage() {
        const remainRate = f(1 - f(Math.min(100, this.sharedRate) / 100))
        return Math.max(0, f(f(this.damage * remainRate) - this.shield))
    }

    /**
     * 使用护盾吸收伤害.
     */
    shieldDamage(shieldValue: number) {
        const costDamage = Math.min(this.getFinalDamage(), shieldValue)
        this.shield = f(this.shield + costDamage)
        return {remainShield: f(shieldValue - costDamage), costDamage}
    }

    /**
     * 复制伤害结算数据.
     */
    copy() {
        const result = new DamageResult(
            this.damage,
            this.critical,
            this.damageType,
            this.missed,
            this.skillType,
            this.execution
        )
        result.sharedRate = this.sharedRate
        result.shield = this.shield
        return result
    }

    /**
     * 按比例创建尚未扣除分摊和护盾的新伤害结果.
     */
    scale(rate: number) {
        return new DamageResult(
            Math.max(0, f(this.damage * rate)),
            this.critical,
            this.damageType,
            this.missed,
            this.skillType,
            this.execution
        )
    }
}

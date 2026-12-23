import {ImpactBase} from './ImpactBase.ts'
import {DamageMode, DamageSource} from '../../damage/Enums.ts'
import {Constants} from '../../Constants.ts'

const f = Math.fround

/**
 * 按每个目标自身的当前, 最大或已损失生命值造成伤害.
 * 创建生命值伤害. Param1 为生命来源, Param2 为比例, Param3 为伤害类型, Param4 为伤害来源, Param5 为 Boss 倍率.
 */
export class Impact_18_HpDamage extends ImpactBase {
    /**
     * 执行生命值比例伤害.
     */
    override execute() {
        const {unit, action, targets, dealDamage} = this.execution
        const template = this.template
        for (const target of targets) {
            const basis =
                template.Param1 === 0
                    ? target.hp
                    : template.Param1 === 1
                      ? target.maxHp
                      : Math.max(0, f(target.maxHp - target.hp))
            const bossRate = target.template.Boss && template.Param5 > 0 ? f(template.Param5 / Constants.MAX_RATE) : 1
            const base = f(f(f(basis * template.Param2) / Constants.MAX_RATE) * bossRate)
            if (base > 0) {
                const initial = template.Param4 === DamageSource.InitialHpDamage
                dealDamage(
                    unit,
                    target,
                    action,
                    base,
                    template.Param3,
                    0,
                    initial ? DamageMode.Initial : DamageMode.Flat
                )
            }
        }
    }
}

import {ImpactBase} from './ImpactBase.ts'

const f = Math.fround

/**
 * 把目标中低于团队平均生命比例的单位治疗到平均比例.
 * 创建团队生命补齐效果.
 * 按当前存活目标的平均生命比例治疗低生命目标.
 */
export class Impact_23_HpBalance extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {unit, action, targets, heal} = this.execution
        // C# Average(float) 以双精度累加, 在治疗前固定全队平均生命比例.
        const average = f(targets.reduce((sum, u) => sum + f(u.hp / u.maxHp), 0) / targets.length)
        for (const ally of targets) heal(unit, ally, action, f(f(ally.maxHp * average) - ally.hp))
    }
}

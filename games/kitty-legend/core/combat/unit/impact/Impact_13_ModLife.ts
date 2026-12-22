import {ImpactBase} from './ImpactBase.ts'

const f = Math.fround

/**
 * 修改buff存活时间
 * 创建 Buff 持续时间修改效果. Param4 可选过滤 BuffPurpose, Param5 表示按触发值倍增.
 * 按确定顺序修改有限时 Buff 的持续时间.
 */
export class Impact_13_ModLife extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {context, targets, buffs} = this.execution
        const template = this.template
        const duration = f(
            (template.Param1 === 0 ? 1 : -1) * template.Param2 * (template.Param5 ? context.trigger.current.value : 1)
        )
        for (const target of targets) buffs.extend(target, template.Param4, duration, template.Param3)
    }
}

import {ImpactBase} from './ImpactBase.ts'
/**
 * 增加, 移除或消耗目标的通用层数.
 * 创建层数操作. Param1 为 BuffEffectTemplate ID, Param2 为变化量, 0 表示消耗全部.
 */
export class Impact_20_Stack extends ImpactBase {
    /**
     * 执行层数变化并发布结果事件.
     */
    override execute() {
        const {action, targets, buffs} = this.execution
        const template = this.template
        for (const target of targets) {
            buffs.addStack(target, template.Param1, template.Param2, action)
        }
    }
}

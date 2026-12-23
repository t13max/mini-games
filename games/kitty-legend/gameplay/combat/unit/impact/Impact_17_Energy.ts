import {EnergyValueSource} from '../../Enums.ts'
import {ImpactBase} from './ImpactBase.ts'
import {Constants} from '../../Constants.ts'

const f = Math.fround

/**
 * 增加或消耗目标能量.
 * 创建能量修改效果.
 */
export class Impact_17_Energy extends ImpactBase {
    /**
     * 执行能量修改. Param2 为 0 固定值, 1 触发值比例, 2 目标属性比例.
     */
    override execute() {
        const {context, targets, energy, action} = this.execution
        const template = this.template
        for (const target of targets) {
            let value = template.Param1
            switch (template.Param2) {
                case EnergyValueSource.Fixed:
                    break
                case EnergyValueSource.TriggerValue:
                    value = f(f(context.trigger.current.value * value) / Constants.MAX_RATE)
                    break
                case EnergyValueSource.TargetAttribute:
                    value = f(f(this.attributeOf(target, template.Param3) * value) / Constants.MAX_RATE)
                    break
                default:
                    throw Error('能量数值来源必须为 0-2')
            }
            if (value >= 0) energy(target, value)
            else context.roster.attrs(target.id).consumeEnergy(-value, action)
        }
    }
}

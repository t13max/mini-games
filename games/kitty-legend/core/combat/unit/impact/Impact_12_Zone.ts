import {ImpactBase} from './ImpactBase.ts'
import {Constants} from '../../Constants.ts'

const f = Math.fround

/**
 * 在首个目标位置创建周期领域.
 * 创建领域效果.
 * 创建固定位置的领域.
 */
export class Impact_12_Zone extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {unit, targets, zones} = this.execution
        const template = this.template
        const first = targets[0]!
        zones.addZone(
            unit.id,
            template.Param1,
            first?.pos ?? unit.pos,
            f(template.Param5 / Constants.MAX_RATE),
            f(template.Param2 / Constants.MAX_RATE),
            f(template.Param3 / Constants.MAX_RATE),
            template.Param4
        )
    }
}

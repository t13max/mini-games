import {ImpactBase} from './ImpactBase.ts'

const f = Math.fround

/**
 * 创建位移效果.
 */
export class Impact_4_Move extends ImpactBase {
    /**
     * 执行拉近, 击退, 瞬移或突进.
     */
    override execute() {
        const {unit, context, targets} = this.execution
        const template = this.template
        for (const target of targets) {
            context.roster
                .movement(unit.id)
                .displace(context.roster.movement(target.id), template.Param1, f(template.Param2 / 100))
        }
    }
}

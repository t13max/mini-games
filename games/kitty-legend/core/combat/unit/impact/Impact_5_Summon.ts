import {ImpactBase} from './ImpactBase.ts'

const f = Math.fround

/**
 * 在释放者周围创建召唤单位.
 * 创建召唤效果.
 */
export class Impact_5_Summon extends ImpactBase {
    /**
     * 执行召唤.
     */
    override execute() {
        const {unit, action, summons} = this.execution
        const template = this.template
        const count = Math.max(1, template.Param2)
        for (let index = 0; index < count; index++) {
            const angle = (2 * Math.PI * index) / count
            const position = {
                X: f(unit.pos.X + f(Math.cos(angle))),
                Y: unit.pos.Y,
                Z: f(unit.pos.Z + f(Math.sin(angle)))
            }
            summons.summon(unit, template.Param1, position, f(template.Param3 / 100), template.Param4, action)
        }
    }
}

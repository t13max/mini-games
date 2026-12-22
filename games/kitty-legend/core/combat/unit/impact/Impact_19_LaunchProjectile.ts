import {ImpactBase} from './ImpactBase.ts'

/**
 * 沿用当前行动上下文发射配置投射物.
 * 创建发射投射物效果. Param1 为 ProjectileTemplate ID, Param2 为每目标发射数量.
 */
export class Impact_19_LaunchProjectile extends ImpactBase {
    /**
     * 向选择出的每个目标发射投射物.
     */
    override execute() {
        const {unit, context, action, targets, projectiles} = this.execution
        const template = this.template
        const bullet = context.tables.ProjectileTemplate.find(row => row.Id === template.Param1)
        if (!bullet) throw Error('缺少弹道配置 ' + template.Param1)
        const count = Math.max(1, template.Param2)
        for (const target of targets) {
            const origin = this.execution.passive ? {X: 0, Y: 0, Z: 0} : unit.pos
            const position = this.execution.passive ? origin : target.pos
            for (let index = 0; index < count; index++)
                projectiles.launch(bullet, unit.id, target.id, position, action.ActionId, action.SkillId, origin)
        }
    }
}

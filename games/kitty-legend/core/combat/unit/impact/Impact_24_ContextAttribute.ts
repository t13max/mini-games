import {ImpactBase} from './ImpactBase.ts'
import {AttrKey} from '../attr/AttrKey.ts'
import {Constants} from '../../Constants.ts'

const f = Math.fround

/**
 * 按触发目标属性或触发值永久修改目标属性.
 * 创建上下文属性修改. Param1 为目标属性, Param2 为 0 触发值或 1 触发目标属性, Param3 为比例, Param4 为触发目标属性.
 */
export class Impact_24_ContextAttribute extends ImpactBase {
    /**
     * 执行永久属性修改.
     */
    override execute() {
        const {context, action, targets, enemy} = this.execution
        const template = this.template
        for (const target of targets) {
            // 处决后目标已从场上移除, 原版读取其属性时按 0 计算.

            const basis =
                template.Param2 === 1
                    ? enemy.hp
                        ? this.attributeOf(enemy, template.Param4)
                        : 0
                    : context.trigger.current.value
            const value = f(f(basis * template.Param3) / Constants.MAX_RATE)
            const attrs = context.roster.attrs(target.id)
            if (template.Param1 === AttrKey.Hp) attrs.addHp(value, action)
            else attrs.modifyEffectAttribute(template.Param1, value, action)
        }
    }
}

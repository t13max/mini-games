import {ImpactBase} from './ImpactBase.ts'
import {AttrKey} from '../attr/AttrKey.ts'
import {Constants} from '../../Constants.ts'

const f = Math.fround

/**
 * 把目标当前生命设置为最大生命的指定比例.
 * 创建生命比例设置效果. Param1 为目标生命比例.
 * 设置目标当前生命.
 */
export class Impact_22_SetHpRate extends ImpactBase {
    /**
     * 执行效果.
     */
    override execute() {
        const {targets, attribute} = this.execution
        const template = this.template
        for (const target of targets) {
            const old = target.hp
            target.hp = f(f(target.maxHp * template.Param1) / Constants.MAX_RATE)
            attribute(target, AttrKey.Hp, old, target.hp)
        }
    }
}

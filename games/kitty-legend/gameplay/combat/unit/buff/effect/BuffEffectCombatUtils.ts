import type {Fighter} from '../../../scenario/CombatScenario.ts'
import {Constants} from '../../../Constants.ts'

/**
 * 取得单位当前生命百分比. 生命上限尚未初始化时按零计算.
 */
export function getHpRate(unit: Pick<Fighter, 'hp' | 'maxHp'>) {
    return unit.maxHp <= 0 ? 0 : Math.fround(Math.fround(unit.hp * Constants.MAX_RATE) / unit.maxHp)
}

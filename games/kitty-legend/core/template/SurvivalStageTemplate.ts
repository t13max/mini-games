import {TemplateBase} from './TemplateBase.ts'

/**
 * 生存玩法关卡模板.
 */
export class SurvivalStageTemplate extends TemplateBase {
    /**
     * 关卡持续时间, 单位为秒.
     */
    Duration = 0

    /**
     * 按执行顺序排列的波次 ID.
     */
    WaveIds: number[] = []

    /**
     * 刷怪区域中心, 格式为 x|y|z.
     */
    SpawnCenter = '0|0|0'

    /**
     * 怪物出生圆周半径.
     */
    SpawnRadius = 0
}

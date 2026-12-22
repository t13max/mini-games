import {TemplateBase} from './TemplateBase.ts'

/**
 * 生存玩法波次模板.
 */
export class SurvivalWaveTemplate extends TemplateBase {
    /**
     * 波次开始时间, 单位为秒.
     */
    StartTime = 0

    /**
     * 波次结束时间, 单位为秒.
     */
    EndTime = 0

    /**
     * 两次刷怪之间的时间, 单位为秒.
     */
    SpawnInterval = 0

    /**
     * 本波次可刷新的怪物模板 ID.
     */
    MonsterIds: number[] = []

    /**
     * 每次刷新的怪物数量.
     */
    SpawnCount = 0

    /**
     * 本波次允许同时存活的最大敌人数.
     */
    MaxAlive = 0
}

import {TemplateBase} from './TemplateBase.ts'

/**
 * 怪物模板.
 */
export class MonsterTemplate extends TemplateBase {
    /**
     * 怪物使用的单位 ID.
     */
    UnitId = 0

    /**
     * 怪物等级.
     */
    Level = 1

    /**
     * 怪物相对单位初始星级的额外星级.
     */
    Quality = 0

    /**
     * 怪物养成阶段, 0 为初始, 1 为进化, 2 为觉醒.
     */
    Stage = 0

    /**
     * 怪物装备预设 ID 集合.
     */
    EquipPresetIds: number[] = []

    /**
     * 怪物饰品 ID 集合.
     */
    AccessoryIds: number[] = []
}

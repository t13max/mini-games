import {TemplateBase} from './TemplateBase.ts'

/**
 * 敌方编组模板.
 */
export class EnemyGroupTemplate extends TemplateBase {
    /**
     * 机制主题.
     */
    Theme = ''

    /**
     * 怪物模板 ID 列表.
     */
    MonsterIds: number[] = []

    /**
     * 是否允许同一单位模板重复出现, 0 表示不允许.
     */
    AllowDuplicateUnit = 0

    /**
     * 描述.
     */
    Desc = ''
}

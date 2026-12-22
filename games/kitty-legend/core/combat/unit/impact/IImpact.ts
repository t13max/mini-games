import type {CombatContext} from '../../CombatContext.ts'
import type {CombatTables} from '../../CombatScenario.ts'
import type {ImpactType} from './ImpactType.ts'

/**
 * 技能效果模板.
 */
export type ImpactTemplate = CombatTables['ImpactTemplate'][number]

/**
 * 技能效果接口.
 */
export interface IImpact {
    /**
     * 战斗上下文.
     */
    readonly context: CombatContext

    /**
     * 技能编号.
     */
    readonly skillId: number

    /**
     * 技能效果枚举.
     */
    readonly impactType: ImpactType

    /**
     * 技能效果模板.
     */
    readonly template: ImpactTemplate

    /**
     * 生成者编号.
     */
    readonly generatorId: number

    /**
     * 目标编号列表.
     */
    readonly targetIds: readonly number[]

    /**
     * 执行效果.
     */
    execute(): void
}

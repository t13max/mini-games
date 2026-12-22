import {TemplateBase} from './TemplateBase.ts'

/**
 * 布阵规则模板.
 */
export class FormationTemplate extends TemplateBase {
    /**
     * 玩法类型.
     */
    Type = 0

    /**
     * 最大上阵数量.
     */
    MaxUnits = 5

    /**
     * 进攻方站位列表, 每项格式为 x|y|z.
     */
    AttackerPositions: string[] = []

    /**
     * 防守方站位列表, 每项格式为 x|y|z.
     */
    DefenderPositions: string[] = []
}

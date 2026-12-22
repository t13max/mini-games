import {TemplateBase} from './TemplateBase.ts'

/**
 * 开局自选角色模板.
 */
export class StarterUnitTemplate extends TemplateBase {
    /**
     * 可选择的单位 ID.
     */
    UnitId = 0

    /**
     * 选择角色后发放的开局奖励 ID.
     */
    RewardId = 0
}

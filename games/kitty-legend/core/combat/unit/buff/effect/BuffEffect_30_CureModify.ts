import {BuffEffectBase} from './BuffEffectBase.ts'

/**
 * 治疗效果修改. 标记效果, 逻辑在 Impact_7_Cure.
 */
export class BuffEffect_30_CureModify extends BuffEffectBase {
    /**
     * 治疗效果修正比例.
     */
    get rate() {
        return this.template.Param1
    }
}

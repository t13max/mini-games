import {BuffEffectBase} from './BuffEffectBase.ts'

/**
 * 延长自身施加的控制效果持续时间.
 */
export class BuffEffect_60_ControlDurationUp extends BuffEffectBase {
    /**
     * 取得控制时间修正值.
     */
    getRate() {
        return this.template.Param1
    }
}

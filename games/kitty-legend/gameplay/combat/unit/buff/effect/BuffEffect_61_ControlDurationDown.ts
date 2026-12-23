import {BuffEffectBase} from './BuffEffectBase.ts'

/**
 * 缩短自身受到的控制效果持续时间.
 */
export class BuffEffect_61_ControlDurationDown extends BuffEffectBase {
    /**
     * 取得控制时间修正值.
     */
    getRate() {
        return this.template.Param1
    }
}

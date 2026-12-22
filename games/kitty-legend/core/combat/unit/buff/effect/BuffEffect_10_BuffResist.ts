import {BuffEffectBase} from './BuffEffectBase.ts'
import type {BuffPurpose} from '../BuffPurpose.ts'

/**
 * 抵抗指定性质的增益或减益.
 */
export class BuffEffect_10_BuffResist extends BuffEffectBase {
    /**
     * 判断目标效果是否会被抵抗.
     */
    canResist(purpose: BuffPurpose) {
        return purpose === this.template.Param1
    }
}

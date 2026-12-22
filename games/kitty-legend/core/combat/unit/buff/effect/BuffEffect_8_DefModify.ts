import {BuffEffectBase, type IBuffEffect} from './BuffEffectBase.ts'

/**
 * 防御力修改. 仅标记, 计算在 DamageModule.
 */
export class BuffEffect_8_DefModify extends BuffEffectBase {
    private currentRate = this.template.Param1

    /**
     * 当前防御修正比例.
     */
    get rate() {
        return this.currentRate
    }

    /**
     * 同类效果追加时保留更大的修正值.
     */
    protected override onAddon(effect: IBuffEffect) {
        if (!(effect instanceof BuffEffect_8_DefModify)) return
        this.currentRate = Math.max(this.rate, effect.rate)
    }
}

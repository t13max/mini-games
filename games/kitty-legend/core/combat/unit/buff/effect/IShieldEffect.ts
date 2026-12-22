import {BuffEffectBase} from './BuffEffectBase.ts'
/**
 * 普通护盾与溢出治疗护盾共用的吸收接口.
 */
export interface IShieldEffect {
    /**
     * 剩余护盾值.
     */
    readonly remaining: number

    /**
     * 扣除本次吸收量.
     */
    cost(value: number): void
}
/**
 * 可参与伤害吸收的效果.
 */
export abstract class ShieldEffectBase extends BuffEffectBase implements IShieldEffect {
    /**
     * 剩余护盾值.
     */
    abstract get remaining(): number

    /**
     * 记录护盾消耗.
     */
    abstract cost(value: number): void
}

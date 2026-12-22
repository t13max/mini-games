import type {BuffEffectTemplate} from '../../../../template/BuffEffectTemplate.ts'
import {BuffEffectBase, type BuffEffectHost} from './BuffEffectBase.ts'

/**
 * 通用层数. Param1 为层数上限.
 */
export class BuffEffect_64_Stack extends BuffEffectBase {
    private current = 0

    constructor(template: BuffEffectTemplate, host: BuffEffectHost) {
        super(template, host)
        if (template.Param1 <= 0) throw Error('通用层数上限必须大于 0')
    }

    /**
     * 当前层数.
     */
    get count() {
        return this.current
    }

    /**
     * 增加或移除指定层数并返回实际变化量.
     */
    modify(delta: number) {
        const old = this.current
        this.current = Math.max(0, Math.min(this.template.Param1, old + delta))
        return this.current - old
    }

    /**
     * 消耗全部层数并返回消耗量.
     */
    consumeAll() {
        const old = this.current
        this.current = 0
        return old
    }

    protected override onInactive() {
        this.current = 0
    }
}

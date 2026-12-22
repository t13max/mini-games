import {BuffEffectBase} from './BuffEffectBase.ts'
import * as AttrUtils from '../../attr/AttrUtils.ts'

/**
 * 属性改变效果. 激活与移除使用同一组属性贡献.
 */
export class BuffEffect_1_Attr extends BuffEffectBase {
    private attributes: ReturnType<typeof AttrUtils.parse> = []

    protected override onActive() {
        this.attributes = AttrUtils.parse(this.template.Param11)
        this.host.modify(this.attributes, 1)
    }

    protected override onInactive() {
        this.host.modify(this.attributes, -1)
        this.attributes = []
    }
}

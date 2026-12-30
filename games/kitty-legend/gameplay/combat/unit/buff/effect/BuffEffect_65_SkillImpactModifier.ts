import type {BuffEffectTemplate} from '../../../../template/Templates.ts'
import {BuffEffectBase, type BuffEffectHost} from './BuffEffectBase.ts'
import {SkillType} from '../../skill/SkillType.ts'

/**
 * 技能效果修改模式.
 */
enum ModifyMode {
    Append = 0,
    Replace = 1
}

/**
 * 在生效期间替换或追加指定技能类型的 Impact 列表.
 */
export class BuffEffect_65_SkillImpactModifier extends BuffEffectBase {
    private readonly impactIds: number[]

    /**
     * 创建技能 Impact 修改器. Param1 为 SkillType, Param2 为 0 追加或 1 替换, Param11 为 Impact ID 列表.
     */
    constructor(template: BuffEffectTemplate, host: BuffEffectHost) {
        super(template, host)
        if (!Object.hasOwn(SkillType, template.Param1)) throw Error('技能 Impact 修改器的技能类型无效')
        if (!Object.hasOwn(ModifyMode, template.Param2)) throw Error('技能 Impact 修改模式必须为 0 或 1')
        this.impactIds = template.Param11.split(',')
            .map(value => value.trim())
            .filter(Boolean)
            .map(value => {
                if (!/^[+-]?[0-9]+$/.test(value) || !Number.isSafeInteger(Number(value)))
                    throw Error('技能 Impact 编号无效: ' + value)
                return Number(value)
            })
        if (!this.impactIds.length) throw Error('技能 Impact 修改器必须配置至少一个 Impact')
    }

    /**
     * 替换时同时取消原技能的弹道.
     */
    get replacesOriginal() {
        return this.template.Param2 === ModifyMode.Replace
    }

    /**
     * 根据技能类型返回修改后的 Impact ID 列表.
     */
    modify(skillType: SkillType, source: number[]) {
        if (skillType !== this.template.Param1) return source
        return this.replacesOriginal ? [...this.impactIds] : source.concat(this.impactIds)
    }
}

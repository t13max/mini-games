import {TemplateBase} from './TemplateBase.ts'

/**
 * buff效果模板
 */
export class BuffEffectTemplate extends TemplateBase {
    /**
     * 效果类型.
     */
    Effect = 0

    /**
     * 激活条件.
     */
    ActiveCondition = ''

    /**
     * 消亡条件.
     */
    DisposedCondition = ''

    /**
     * 整数参数 1.
     */
    Param1 = 0

    /**
     * 整数参数 2.
     */
    Param2 = 0

    /**
     * 整数参数 3.
     */
    Param3 = 0

    /**
     * 整数参数 4.
     */
    Param4 = 0

    /**
     * 整数参数 5.
     */
    Param5 = 0

    /**
     * 整数参数 6.
     */
    Param6 = 0

    /**
     * 持续伤害流派, 仅在持续伤害效果上使用.
     */
    Param7 = 0

    /**
     * 字符串参数 1.
     */
    Param11 = ''

    /**
     * 字符串参数 2.
     */
    Param12 = ''

    /**
     * 字符串参数 3.
     */
    Param13 = ''

    /**
     * 描述.
     */
    Desc = ''
}

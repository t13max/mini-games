import {TemplateBase} from './TemplateBase.ts'

/**
 * Impact模板
 */
export class ImpactTemplate extends TemplateBase {
    /**
     * 效果类型.
     */
    Impact = 0

    /**
     * 触发概率, 百分比, 0 表示必定触发.
     */
    Probability = 0

    /**
     * 目标选择器.
     */
    Selector = 0

    /**
     * 目标选择的最大距离, 单位为米.
     */
    SelectRange = 0

    /**
     * 范围选择半径或直线宽度, 单位为米.
     */
    SelectRadius = 0

    /**
     * 锥形选择角度.
     */
    SelectAngle = 0

    /**
     * 最多选择目标数量, 0 表示不限制.
     */
    MaxTargets = 0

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
     * 描述.
     */
    Desc = ''

    /**
     * 效果命中时播放的特效资源标识.
     */
    Effect = ''

    /**
     * 效果命中特效缩放.
     */
    EffectScale = 1
}

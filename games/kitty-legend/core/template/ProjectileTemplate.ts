import {TemplateBase} from './TemplateBase.ts'

/**
 * 投射物模板
 */
export class ProjectileTemplate extends TemplateBase {
    /**
     * 名字.
     */
    Name = ''

    /**
     * 投射物类型.
     */
    Type = 0

    /**
     * 飞行速度.
     */
    Speed = 0

    /**
     * 飞行范围.
     */
    Range = 0

    /**
     * 碰撞半径.
     */
    Radius = 0

    /**
     * 存活时间, 单位为秒.
     */
    LifeTime = 0

    /**
     * 最大命中次数.
     */
    Count = 0

    /**
     * 命中触发的效果 ID 列表.
     */
    Impacts: number[] = []

    /**
     * 模型资源标识.
     */
    Model = ''

    /**
     * 模型表现缩放.
     */
    ModelScale = 1

    /**
     * 投射物命中时播放的特效资源标识.
     */
    ImpactEffect = ''

    /**
     * 投射物命中特效缩放.
     */
    ImpactEffectScale = 1

    /**
     * 描述.
     */
    Desc = ''
}

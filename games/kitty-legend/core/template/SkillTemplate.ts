import {TemplateBase} from './TemplateBase.ts'

/**
 * 技能模板
 */
export class SkillTemplate extends TemplateBase {
    /**
     * 名字.
     */
    Name = ''

    /**
     * 技能类型.
     */
    Type = 0

    /**
     * 技能效果 ID 列表.
     */
    Impacts: number[] = []

    /**
     * 普通攻击每多少次触发一次附加效果.
     */
    TriggerEvery = 0

    /**
     * 普通攻击计数触发的附加效果 ID 列表.
     */
    TriggerImpacts: number[] = []

    /**
     * 施法时间, 单位为秒.
     */
    CastTime = 0

    /**
     * 技能冷却时间, 单位为秒.
     */
    Cooldown = 0

    /**
     * 技能释放后的后摇时间, 单位为秒.
     */
    RecoveryTime = 0

    /**
     * 描述.
     */
    Desc = ''

    /**
     * 解锁所需进化阶段.
     */
    UnlockStage = 0

    /**
     * 弹道模板 ID, 0 表示技能直接生效.
     */
    ProjectileId = 0

    /**
     * 技能释放动画类型.
     */
    AnimationType = 0

    /**
     * 技能释放动画变体.
     */
    AnimationVariant = 0

    /**
     * 技能吟唱期间播放的特效资源标识.
     */
    CastEffect = ''

    /**
     * 技能吟唱特效缩放.
     */
    CastEffectScale = 1
}

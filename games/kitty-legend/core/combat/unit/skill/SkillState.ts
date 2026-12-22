/**
 * 技能状态枚举
 */
export enum SkillState {
    /**
     * 就绪
     */
    Ready = 0,

    /**
     * 蓄力
     */
    Charging = 1,

    /**
     * 施法中
     */
    Casting = 2,

    /**
     * 后摇中
     */
    Recovery = 3,

    /**
     * 冷却中
     */
    Cooldown = 4
}

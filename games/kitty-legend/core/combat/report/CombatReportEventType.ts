/**
 * 战报事件类型.
 */
export enum CombatReportEventType {
    /**
     * 战斗开始.
     */
    CombatStarted = 1,

    /**
     * 单位属性发生变化.
     */
    AttributeChanged = 2,

    /**
     * 单位造成伤害.
     */
    Damage = 3,

    /**
     * 单位恢复生命.
     */
    Heal = 4,

    /**
     * 单位获得 Buff.
     */
    BuffAdded = 5,

    /**
     * 单位的 Buff 被移除.
     */
    BuffRemoved = 6,

    /**
     * 单位死亡.
     */
    UnitDied = 7,

    /**
     * 单位复活.
     */
    UnitRespawned = 8,

    /**
     * 战斗结束.
     */
    CombatFinished = 9,

    /**
     * 单位执行行动.
     */
    Action = 10,

    /**
     * 单位 AI 状态变化.
     */
    StateChanged = 11,

    /**
     * 单位释放技能.
     */
    SkillCast = 12,

    /**
     * 技能效果开始执行.
     */
    Impact = 13,

    /**
     * 投射物开始飞行.
     */
    ProjectileLaunched = 14,

    /**
     * 投射物命中单位.
     */
    ProjectileHit = 15,

    /**
     * 单位弹出战斗提示.
     */
    Tips = 16,

    /**
     * 战斗中动态加入单位.
     */
    UnitSpawned = 17,

    /**
     * 技能到达逻辑释放时点.
     */
    SkillReleased = 18,

    /**
     * 技能行动被中断.
     */
    SkillInterrupted = 19,

    /**
     * 玩法进入新的波次.
     */
    WaveStarted = 20
}

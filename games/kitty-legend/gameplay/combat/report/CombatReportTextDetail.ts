/**
 * 人类战报的详细程度.
 */
export enum CombatReportTextDetail {
    /**
     * 只显示玩家关心的战斗行为.
     */
    Readable = 0,

    /**
     * 额外显示 Impact, 属性和状态等调试事件.
     */
    Full = 1
}

/**
 * 单位状态.
 */
export enum UnitState {
    /**
     * 出生
     */
    Born = 1,

    /**
     * 空闲
     */
    Idle = 2,

    /**
     * 追击
     */
    Chase = 3,

    /**
     * 行动
     */
    Action = 4,

    /**
     * 远离
     */
    Flee = 5,

    /**
     * 徘徊
     */
    Wander = 6,

    /**
     * 随机移动
     */
    RandomMove = 7,

    /**
     * 死亡
     */
    Dead = 8
}

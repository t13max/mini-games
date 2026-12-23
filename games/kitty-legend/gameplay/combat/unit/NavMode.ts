/**
 * 战斗执行模式.
 */
export enum NavMode {
    /**
     * 纯逻辑直线导航.
     */
    Direct = 1,

    /**
     * Unity NavMesh 导航.
     */
    UnityNavMesh = 2,

    /**
     * 战报回放.
     */
    Replay = 3
}

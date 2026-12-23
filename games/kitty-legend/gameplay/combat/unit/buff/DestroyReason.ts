/**
 * 销毁原因
 */
export enum DestroyReason {
    /**
     * 正常移除
     */
    Remove = 0,

    /**
     * 驱散
     */
    Breakup = 1,

    /**
     * 替换
     */
    Replace = 2,

    /**
     * 转移
     */
    Transfer = 3,

    /**
     * 宿主死亡
     */
    HostDead = 4
}

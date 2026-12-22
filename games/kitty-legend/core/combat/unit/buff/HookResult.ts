/**
 * buff挂载结果
 */
export enum HookResult {
    /**
     * 挂载成功.
     */
    Success = 0,

    /**
     * 挂载失败.
     */
    Failed = 1,

    /**
     * 忽略本次挂载.
     */
    Ignore = 2
}

/**
 * buff状态
 */
export enum BuffStatus {
    /**
     * 挂载
     */
    Attached = 0,

    /**
     * 激活生效
     */
    Active = 1,

    /**
     * 失效(暂时)
     */
    Inactive = 2,

    /**
     * 移除
     */
    Removed = 3
}

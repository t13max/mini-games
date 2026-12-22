/**
 * 业务调用错误码.
 */
export enum ErrorCode {
    /**
     * 没有错误.
     */
    None = 0,

    /**
     * 请求参数无效.
     */
    InvalidArgument = 1,

    /**
     * 请求的配置不存在.
     */
    TemplateNotFound = 2,

    /**
     * 请求的存档实体不存在.
     */
    DataNotFound = 3,

    /**
     * 资源数量不足.
     */
    ResourceNotEnough = 4,

    /**
     * 当前状态不允许执行操作.
     */
    InvalidState = 5,

    /**
     * 功能尚未解锁.
     */
    NotUnlocked = 6,

    /**
     * 战斗执行失败.
     */
    CombatFailed = 7,

    /**
     * 命令执行时发生未预期的内部错误.
     */
    InternalError = 8,

    /**
     * 操作在提交前被取消.
     */
    Cancelled = 9
}

/**
 * 失败结果不能使用成功码.
 */
export type FailureCode = Exclude<ErrorCode, ErrorCode.None>

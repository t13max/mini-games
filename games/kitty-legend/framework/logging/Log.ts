/**
 * 游戏日志级别.
 */
export enum LogLevel {
    /**
     * 普通信息.
     */
    Info = 1,

    /**
     * 警告.
     */
    Warning = 2,

    /**
     * 错误.
     */
    Error = 3
}

/**
 * 是否只输出错误日志.
 */
let isQuiet = false

/**
 * 设定静默模式并返回原状态, 便于命令结束时恢复.
 */
export function setQuiet(value: boolean) {
    const previous = isQuiet
    isQuiet = value
    return previous
}

/**
 * 记录普通信息.
 */
export function info(message: string) {
    if (!isQuiet) write(LogLevel.Info, message)
}

/**
 * 记录警告.
 */
export function warning(message: string) {
    if (!isQuiet) write(LogLevel.Warning, message)
}

/**
 * 记录错误.
 */
export function error(message: string) {
    write(LogLevel.Error, message)
}

function write(level: LogLevel, message: string) {
    if (typeof window === 'undefined')
        console.error(
            level === LogLevel.Info && message.startsWith('[') ? message : '[' + LogLevel[level] + '] ' + message
        )
    else if (level === LogLevel.Error) console.error(message)
    else if (level === LogLevel.Warning) console.warn(message)
    else console.info(message)
}

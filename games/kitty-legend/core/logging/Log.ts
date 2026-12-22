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
 * 根据当前运行环境输出日志. CLI 保留标准输出供 JSON 战报和命令结果使用.
 */
export class Log {
    /**
     * 是否只输出错误日志.
     */
    static quiet = false

    /**
     * 记录普通信息.
     */
    static info(message: string) {
        if (!this.quiet) this.write(LogLevel.Info, message)
    }

    /**
     * 记录警告.
     */
    static warning(message: string) {
        if (!this.quiet) this.write(LogLevel.Warning, message)
    }

    /**
     * 记录错误.
     */
    static error(message: string) {
        this.write(LogLevel.Error, message)
    }

    private static write(level: LogLevel, message: string) {
        if (typeof window === 'undefined')
            console.error(
                level === LogLevel.Info && message.startsWith('[') ? message : '[' + LogLevel[level] + '] ' + message
            )
        else if (level === LogLevel.Error) console.error(message)
        else if (level === LogLevel.Warning) console.warn(message)
        else console.info(message)
    }
}

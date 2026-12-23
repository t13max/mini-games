/**
 * 文件访问抽象层, 屏蔽文件夹和 ZIP 包的差异.
 */
export interface IFileProvider {
    /**
     * 来源路径, 用于日志和排序.
     */
    readonly sourcePath: string

    /**
     * 指定路径相对根目录的文件是否存在.
     */
    exists(path: string): boolean

    /**
     * 打开指定文件, 返回由调用方持有的字节副本.
     */
    openRead(path: string): Uint8Array

    /**
     * 列举目录下直接子文件名, 不含路径. 目录不存在返回空集合.
     */
    getFiles(dir: string): string[]
}

/**
 * 将包内相对路径统一为斜线分隔, 禁止越过根目录.
 */
export function normalizePath(path: string) {
    const parts = path.replaceAll('\\', '/').split('/').filter(Boolean)
    if (parts.some(part => part === '..' || part === '.' || part.includes(':') || part.includes('\0'))) {
        throw Error('无效的包内路径 ' + path)
    }
    return parts.join('/')
}

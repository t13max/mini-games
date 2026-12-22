import {unzipSync} from 'fflate'
import {normalizePath, type IFileProvider} from './IFileProvider.ts'

/**
 * 基于 ZIP 压缩包的文件访问实现, 无需解压到磁盘.
 */
export class ZipFileProvider implements IFileProvider {

    private readonly files = new Map<string, {name: string; data: Uint8Array}>()

    constructor(
        readonly sourcePath: string,
        bytes: Uint8Array,
        accept: (name: string) => boolean = () => true
    ) {
        const seen = new Set<string>()
        let total = 0
        const archive = unzipSync(bytes, {
            filter(entry) {
                if (entry.name.endsWith('/') || !accept(entry.name)) return false
                const key = normalizePath(entry.name).toLowerCase()
                total += entry.originalSize
                if (seen.has(key) || total > 16 * 1024 * 1024) throw Error('ZIP 配置重复或超过 16 MiB')
                seen.add(key)
                return true
            }
        })
        for (const [path, data] of Object.entries(archive)) {
            const name = normalizePath(path)
            this.files.set(name.toLowerCase(), {name, data})
        }
    }

    /**
     * 查询压缩包内是否存在文件.
     */
    exists(path: string) {
        return this.files.has(normalizePath(path).toLowerCase())
    }

    /**
     * 读取独立副本, 避免调用方修改缓存内容.
     */
    openRead(path: string) {
        const entry = this.files.get(normalizePath(path).toLowerCase())
        if (!entry) throw Error('ZIP 内找不到条目 ' + path)
        return entry.data.slice()
    }

    /**
     * 列举直接子文件, 不递归进入更深目录.
     */
    getFiles(dir: string) {
        const prefix = normalizePath(dir).toLowerCase()
        const names: string[] = []
        for (const {name} of this.files.values()) {
            const slash = name.lastIndexOf('/')
            if (name.substring(0, slash).toLowerCase() === prefix) names.push(name.slice(slash + 1))
        }
        return names.sort()
    }
}

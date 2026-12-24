import {existsSync, lstatSync, readFileSync, readdirSync, realpathSync} from 'node:fs'
import {join} from 'node:path'
import {normalizePath, type IFileProvider} from '../../../framework/io/IFileProvider.ts'

/**
 * 基于文件系统目录的文件访问实现.
 */
export class FolderFileProvider implements IFileProvider {
    /**
     * 根目录绝对路径.
     */
    readonly root: string

    constructor(root: string) {
        this.root = realpathSync(root)
    }

    /**
     * 来源路径, 用于日志和排序.
     */
    get sourcePath() {
        return this.root
    }

    private abs(path: string) {
        let full = this.root
        for (const part of normalizePath(path).split('/').filter(Boolean)) {
            // 原版文件夹常用 Tables, 在大小写敏感的文件系统上也兼容读取.
            if (!existsSync(join(full, part)) && existsSync(full) && lstatSync(full).isDirectory()) {
                const matches = readdirSync(full).filter(name => name.toLowerCase() === part.toLowerCase())
                if (matches.length > 1) throw Error('Mod 文件名大小写冲突 ' + path)
                full = join(full, matches[0] ?? part)
            } else full = join(full, part)
            if (existsSync(full) && lstatSync(full).isSymbolicLink()) throw Error('Mod 目录内不允许链接 ' + path)
        }
        return full
    }

    /**
     * 检查指定路径是否为普通文件.
     */
    exists(path: string) {
        const file = this.abs(path)
        return existsSync(file) && lstatSync(file).isFile()
    }

    /**
     * 打开目录内的文件.
     */
    openRead(path: string) {
        return readFileSync(this.abs(path))
    }

    /**
     * 列举直接子文件, 不包括文件夹和符号链接.
     */
    getFiles(dir: string) {
        const full = this.abs(dir)
        if (!existsSync(full) || !lstatSync(full).isDirectory()) return []
        return readdirSync(full, {withFileTypes: true})
            .filter(file => file.isFile())
            .map(file => file.name)
            .sort()
    }
}

import type {ModInfo} from '../../framework/mod/ModInfo.ts'
import {resolveEntry, MOD_SOURCES} from './ModManager.ts'
import type {ModManifest} from '../../framework/mod/ModManifest.ts'
import {tableSchema} from '../template/Templates.ts'
import {ZipFileProvider} from '../../framework/io/ZipFileProvider.ts'
import type {IFileProvider} from '../../framework/io/IFileProvider.ts'

/**
 * 与原版一致, 缺省命名空间使用 Mod ID.
 */
export function parseContent(files: Map<string, string>): ModInfo {
    const tables = new Map<string, unknown>()
    let manifest: ModManifest | undefined
    for (const [path, source] of files) {
        if (/\.[jt]s$/i.test(path)) continue
        const value = JSON.parse(source.replace(/^\uFEFF/, ''))
        if (/^mod\.json$/i.test(path)) {
            if (manifest || !value || typeof value.id !== 'string' || !/^[a-z0-9._-]+$/i.test(value.id))
                throw Error('Mod 清单 ID 无效或重复')
            const data = {
                name: value.id,
                author: '',
                description: '',
                version: '',
                assembly: '',
                loadOrder: 0,
                dependencies: [],
                ...value
            }
            if (data.assembly || data.script || data.sdk !== undefined)
                throw Error('请使用 entry 指定 TS 或 JS 代码入口')
            if (
                ![data.name, data.version, data.author, data.description].every(v => typeof v === 'string') ||
                !Number.isSafeInteger(data.loadOrder) ||
                !Array.isArray(data.dependencies) ||
                !data.dependencies.every((id: unknown) => typeof id === 'string' && id.trim())
            )
                throw Error('Mod 清单字段无效: ' + value.id)
            data.namespace = data.namespace || data.id
            if (typeof data.namespace !== 'string' || !/^[a-z0-9._-]+$/i.test(data.namespace))
                throw Error('Mod 命名空间无效')
            if (data.entry && typeof data.entry !== 'string') throw Error('代码入口名无效')
            if (!/\.[jt]s$/i.test(data.entry ?? '')) resolveEntry(data)
            manifest = data
        } else {
            const name = /^tables\/([^/]+)\.json$/i.exec(path)?.[1]
            if (!name || !Object.hasOwn(tableSchema, name) || tables.has(name))
                throw Error('未知或重复的配置表 ' + path)
            tables.set(name, value)
        }
    }
    if (!manifest) throw Error('Mod 根目录缺少 mod.json')
    if (manifest.entry && /\.[jt]s$/i.test(manifest.entry)) {
        const source = files.get(manifest.entry)
        if (!source) throw Error('找不到代码入口 ' + manifest.entry)
        return {manifest, tables, source}
    }
    return {manifest, tables}
}

/**
 * 目录与压缩包经同一入口解析清单与配表.
 */
export function readContent(provider: IFileProvider) {
    const files = new Map<string, string>()
    const decoder = new TextDecoder('utf8', {fatal: true})
    for (const name of provider.getFiles('')) {
        if (/\.[jt]s$/i.test(name)) files.set(name, decoder.decode(provider.openRead(name)))
    }
    if (provider.exists('mod.json')) files.set('mod.json', decoder.decode(provider.openRead('mod.json')))
    for (const name of provider.getFiles('tables')) {
        if (!name.toLowerCase().endsWith('.json')) continue
        const path = 'tables/' + name
        files.set(path, decoder.decode(provider.openRead(path)))
    }
    const content = parseContent(files)
    MOD_SOURCES.set(content.manifest, {
        path: provider.sourcePath,
        type: provider instanceof ZipFileProvider ? 'Zip' : 'Folder'
    })
    return content
}

/**
 * 只在内存读取清单, 入口和配置表. 限制单包解压总量, 不落盘.
 */
export function parseZip(bytes: Uint8Array, sourcePath = 'Mod.zip') {
    return readContent(
        new ZipFileProvider(sourcePath, bytes, name => /^(mod\.json|[^/]+\.[jt]s|tables\/[^/]+\.json)$/i.test(name))
    )
}

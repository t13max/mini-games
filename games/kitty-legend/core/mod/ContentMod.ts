import {compileScript} from './ScriptCompiler.ts'
import {bindScript} from './ScriptMod.ts'
import {resolveEntry} from './ModRegistry.ts'
import {MOD_SOURCES, type ModManifest} from './ModManager.ts'
import {tableSchema} from '../template/TemplateRegistry.ts'
import {ZipFileProvider} from '../io/ZipFileProvider.ts'
import type {IFileProvider} from '../io/IFileProvider.ts'

/**
 * 清单关联的 SDK 回调仅在当前会话启用时注册.
 */
export interface ContentMod {
    /**
     * 内容包元数据.
     */
    manifest: ModManifest

    /**
     * 由模板管理器逐行校验的原始表数据.
     */
    tables: Map<string, unknown>
}

/**
 * 与原版一致, 缺省命名空间使用 Mod ID.
 */
export function parseContent(files: Map<string, string>): ContentMod {
    const tables = new Map<string, unknown>()
    let manifest: ModManifest | undefined
    for (const [path, source] of files) {
        if (path === 'logic.js') continue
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
            if (data.assembly || data.script) throw Error('不执行外部代码入口')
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
            resolveEntry(data)
            manifest = data
        } else {
            const name = /^tables\/([^/]+)\.json$/i.exec(path)?.[1]
            if (!name || !Object.hasOwn(tableSchema, name) || tables.has(name))
                throw Error('未知或重复的配置表 ' + path)
            tables.set(name, value)
        }
    }
    if (!manifest) throw Error('Mod 根目录缺少 mod.json')
    if (manifest.sdk) bindScript(manifest, compileScript(files.get(manifest.sdk) ?? ''))
    return {manifest, tables}
}

/**
 * 目录与压缩包经同一入口解析清单与配表.
 */
export function readContent(provider: IFileProvider) {
    const files = new Map<string, string>()
    const decoder = new TextDecoder('utf8', {fatal: true})
    if (provider.exists('logic.js')) files.set('logic.js', decoder.decode(provider.openRead('logic.js')))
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
 * 只在内存读取清单, logic.js 和配置表. 限制单包解压总量, 不落盘.
 */
export function parseZip(bytes: Uint8Array, sourcePath = 'Mod.zip') {
    return readContent(
        new ZipFileProvider(sourcePath, bytes, name => /^(mod\.json|logic\.js|tables\/[^/]+\.json)$/i.test(name))
    )
}

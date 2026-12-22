import {registerModEntry} from '../core/mod/ModRegistry.ts'
import {pathToFileURL} from 'node:url'

import {FolderFileProvider} from './FolderFileProvider.ts'
import {readFileSync, readdirSync, existsSync, mkdirSync, renameSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {PathUtils} from './PathUtils.ts'
import {readContent, parseZip, type ContentMod} from '../core/mod/ContentMod.ts'
import {TemplateManager} from '../core/template/TemplateManager.ts'
import {tableSchema} from '../core/template/TemplateRegistry.ts'
import type {Tables} from '../core/template/TemplateRegistry.ts'

// 仅从项目源码中的可信目录发现入口. -m 提供的目录和 ZIP 只供数据与受限脚本解析.
async function discoverEntriesAsync() {
    for (const root of ['example-mods', 'trusted-mods']) {
        const folder = join(PathUtils.projectRootPath, root)
        if (!existsSync(folder)) continue
        for (const child of readdirSync(folder, {withFileTypes: true})) {
            if (!child.isDirectory()) continue
            const dir = join(folder, child.name)
            const path = join(dir, 'mod.json')
            if (!existsSync(path)) continue
            const {id, entry} = json(path)
            if (!entry) continue
            if (typeof entry !== 'string' || !/^\w+Mod$/.test(entry)) throw Error('可信入口名无效 ' + path)
            const source = join(dir, entry + (existsSync(join(dir, entry + '.ts')) ? '.ts' : '.js'))
            const module = await import(pathToFileURL(source).href)
            if (typeof module[entry] !== 'function') throw Error('未找到可信入口 ' + source)
            registerModEntry(id, entry, module[entry])
        }
    }
}
await discoverEntriesAsync()

function json(path: URL | string) {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))
}

function readFolder(folder: string) {
    return readContent(new FolderFileProvider(folder))
}

/**
 * 支持原版 -m 目录, 单个 Mod 文件夹和单个 ZIP.
 * 按路径排序作为同优先级的稳定顺序, order.json 可显式指定优先项.
 */
function scanMods(path: string) {
    const packs: ContentMod[] = []
    let order: string[] = []
    if (/\.zip$/i.test(path)) packs.push(parseZip(readFileSync(path), path))
    else if (existsSync(join(path, 'mod.json'))) packs.push(readFolder(path))
    else {
        const children = readdirSync(path, {withFileTypes: true})
        children.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
        for (const child of children) {
            const file = join(path, child.name)
            if (child.isDirectory() && existsSync(join(file, 'mod.json'))) packs.push(readFolder(file))
            if (child.isFile() && /\.zip$/i.test(child.name)) packs.push(parseZip(readFileSync(file), file))
            if (child.isFile() && child.name === 'order.json') {
                const ids = json(file)?.Ids
                if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string'))
                    throw Error('order.json 需要 Ids 字符串数组')
                order = ids
            }
        }
    }
    if (!packs.length) throw Error('未找到 Mod, 请检查目录或 ZIP 根目录的 mod.json')
    return {packs, order}
}

/**
 * Mod 进度与原版分开. 已验证的稳定 ID 索引及各组合存档使用同一文件原子替换.
 */
export function openMods(path: string) {
    const {packs, order} = scanMods(path)
    const base = Object.fromEntries(
        Object.keys(tableSchema).map(name => [name, json(join(PathUtils.vanillaModPath, 'tables', name + '.json'))])
    ) as Tables
    const dir = PathUtils.gameRootPath
    const file = join(dir, 'kitty-legend-mods.json')
    const stored = existsSync(file) ? json(file) : {entries: {}, profiles: {}}
    if (!stored?.profiles || typeof stored.profiles !== 'object' || Array.isArray(stored.profiles))
        throw Error('Mod 存档容器无效')
    const templates = new TemplateManager(base, packs, stored.entries, order)
    templates.initialize()
    const content = templates.content
    const {profile, entries} = content
    function publish(profiles: Record<string, unknown>) {
        mkdirSync(dir, {recursive: true})
        writeFileSync(file + '.tmp', JSON.stringify({entries, profiles}, null, 2))
        renameSync(file + '.tmp', file)
        stored.profiles = profiles
    }
    const active = stored.profiles[profile]
    if (active === null) throw Error('Mod 存档内容无效')
    const publishRegistry = () => {
        if (JSON.stringify(entries) !== JSON.stringify(stored.entries)) publish(stored.profiles)
    }
    return {
        ...content,
        publishRegistry,
        saveOrder(ids: string[]) {
            if (/\.zip$/i.test(path) || existsSync(join(path, 'mod.json'))) throw Error('请指定包含多个 Mod 的根目录')
            const orderFile = join(path, 'order.json')
            writeFileSync(orderFile + '.tmp', JSON.stringify({Ids: ids}, null, 2) + '\n')
            renameSync(orderFile + '.tmp', orderFile)
        },
        templates,
        load: () => stored.profiles[profile] ?? null,
        save: (value: unknown) => publish({...stored.profiles, [profile]: value})
    }
}

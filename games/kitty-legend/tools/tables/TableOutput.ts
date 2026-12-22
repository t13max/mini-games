import {mkdtemp, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import type {Tables} from '../../core/template/TemplateRegistry.ts'

/**
 * 比较解析后的完整数据. 保留未变更表的格式, 仅在所有文件写好后切换目录.
 */
export async function replaceOutputAsync(parent: string, tables: Tables, shouldWrite: boolean) {
    const target = join(parent, 'tables')
    const existing = await readdir(target)
    const expected = new Set(Object.keys(tables).map(name => name + '.json'))
    const extra = existing.filter(name => !expected.has(name))
    if (extra.length) throw Error('导出目录存在未识别文件, 请先核对: ' + extra.join(', '))
    const changed: string[] = []
    const files = new Map<string, string>()
    for (const [name, rows] of Object.entries(tables)) {
        const file = name + '.json'
        const source = existing.includes(file) ? await readFile(join(target, file), 'utf8') : undefined
        if (
            source &&
            isDeepStrictEqual(
                rows.map(row => ({...row})),
                JSON.parse(source.replace(/^\uFEFF/, ''))
            )
        ) {
            files.set(file, source)
        } else {
            changed.push(file)
            files.set(file, JSON.stringify(rows, null, 2) + '\n')
        }
    }
    if (!changed.length) return changed
    if (!shouldWrite) throw Error('以下表与 Excel 不一致: ' + changed.join(', '))
    const stage = await mkdtemp(join(parent, '.tables-stage-'))
    const backup = stage + '-backup'
    try {
        for (const [file, content] of files) await writeFile(join(stage, file), content)
        await rename(target, backup)
        try {
            await rename(stage, target)
        } catch (cause) {
            await rename(backup, target)
            throw cause
        }
    } finally {
        await rm(stage, {recursive: true, force: true})
    }
    await rm(backup, {recursive: true})
    return changed
}

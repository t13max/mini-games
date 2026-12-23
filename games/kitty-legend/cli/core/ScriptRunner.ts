import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'

/**
 * 每行一条普通 CLI 命令. 忽略注释和空行, 首次失败时保留原始行号.
 */
export function runScript(file: string, execute: (command: string) => string | undefined) {
    const path = resolve(file)
    const lines = readFileSync(path, 'utf8').split(/\r?\n/)
    const output: string[] = []
    for (const [index, raw] of lines.entries()) {
        const line = raw.trim().replace(/\s+/g, ' ')
        if (!line || line.startsWith('#')) continue
        try {
            const result = execute(line)
            if (result === undefined) throw Error('命令或单位编号无效')
            output.push(result)
        } catch (error) {
            throw Error(
                '脚本第 ' + (index + 1) + ' 行执行失败, ' + (error instanceof Error ? error.message : String(error)),
                {cause: error}
            )
        }
    }
    return {Script: path, Success: true, Output: output}
}

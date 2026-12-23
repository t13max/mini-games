import {existsSync, mkdirSync, readFileSync, writeFileSync, renameSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {join} from 'node:path'
import * as PathUtils from './utils/PathUtils.ts'
import {runCli} from './main.ts'

const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: Boolean(process.stdin.isTTY)
})
const lines = rl[Symbol.asyncIterator]()
const exit = Symbol('exit')
async function ask(prompt: string) {
    process.stdout.write(prompt + ' › ')
    const line = await lines.next()
    if (line.done) throw exit
    return line.value.trim()
}

const dir = PathUtils.gameRootPath()
const path = join(dir, 'kitty-legend.json')
const load = () => {
    if (!existsSync(path)) return null
    const value = JSON.parse(readFileSync(path, 'utf8'))
    // null 专用于尚未创建的存档, 防止误把已有的损坏文件当作空槽覆盖.
    if (value === null) throw Error('存档内容为 null, 已保留原文件')
    return value
}
function save(data: unknown) {
    mkdirSync(dir, {recursive: true})
    writeFileSync(path + '.tmp', JSON.stringify(data, null, 2))
    renameSync(path + '.tmp', path)
}

try {
    await runCli({ask, load, save, args: process.argv.slice(2)})
} catch (error) {
    if (error !== exit) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
    }
} finally {
    rl.close()
}

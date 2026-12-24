import '../web/mod/ModDiscovery.ts'
import {existsSync} from 'node:fs'
import {createTestArchive, TEST_MOD_SOURCE} from './modFixture.ts'
import {expect, it} from 'vitest'
import {spawnSync} from 'node:child_process'
import {mkdtemp, readFile, writeFile, rm, mkdir, copyFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {zipSync, strToU8} from 'fflate'
import {parseZip} from '../gameplay/mod/ModLoader.ts'
import itemRows from '../example-mods/amber/tables/ItemTemplate.json'

const game = fileURLToPath(new URL('../', import.meta.url))
const entry = fileURLToPath(new URL('../../../platform/cli/index.js', import.meta.url))

function run(home: string, args: string[], input = '') {
    return spawnSync(
        process.execPath,
        existsSync(entry)
            ? [entry, 'kitty-legend', ...args]
            : ['--import', 'tsx', fileURLToPath(new URL('../tools/cli/standalone.ts', import.meta.url)), ...args],
        {
            encoding: 'utf8',
            env: {...process.env, MINI_GAMES_HOME: home},
            input,
            timeout: 15000
        }
    )
}

function pack(id: string, items: unknown, extra = {}) {
    return zipSync({
        'mod.json': strToU8(JSON.stringify({id, version: '1', ...extra})),
        'tables/ItemTemplate.json': strToU8(JSON.stringify(items))
    })
}

it('拒绝未知的预编译入口, 不支持的程序集和缺失的 JS 文件', () => {
    expect(() => parseZip(pack('a', [], {entry: 'UnknownMod'}))).toThrow('代码入口')
    expect(() => parseZip(pack('a', [], {assembly: 'a.dll'}))).toThrow('代码入口')
    expect(() => parseZip(pack('a', [], {entry: 'a.js'}))).toThrow('代码入口')
    expect(() => parseZip(zipSync({'folder/mod.json': strToU8('{}')}))).toThrow('根目录')
})

it('CLI 文件夹和 ZIP 共用稳定 ID, 保留原版存档并拒绝损坏的覆盖配置', async () => {
    const home = await mkdtemp(join(tmpdir(), 'kitty-mod-'))
    const dir = join(home, 'mods')
    const zip = join(home, 'data.zip')
    try {
        await writeFile(zip, createTestArchive())
        const original = run(home, ['save', 'create', 'Cli', '42'])
        expect(original.status, original.stderr).toBe(0)
        const file = join(home, 'kitty-legend.json')
        const before = await readFile(file, 'utf8')
        const list = run(
            home,
            ['-m', join(game, 'example-mods', 'amber')],
            'mod list\nmod lookup ItemTemplate amber:medal\ncatalog show 1001\nsave create Cli 12\n0\n'
        )
        expect(list.status, list.stderr).toBe(0)
        expect(list.stderr.trim()).toBe('[amber] 琥珀骑士已加载')
        expect(list.stdout).toContain('琥珀盾击')
        const id = list.stdout.match(/itemtemplate:amber:medal\s+(\d+)/)?.[1]
        expect(Number(id)).toBeGreaterThanOrEqual(10000)
        expect(run(home, ['save', 'show', '-m', zip]).stdout).toContain('seed=12')
        await mkdir(dir)
        await copyFile(zip, join(dir, 'z.zip'))
        await writeFile(join(dir, 'a.zip'), pack('other', itemRows))
        const order = run(home, ['-m', dir, 'mod', 'order', 'other', 'amber', '--json'])
        expect(order.status, order.stderr).toBe(0)
        expect(JSON.parse(order.stdout).Mods.map((mod: {Id: string}) => mod.Id)).toEqual(['vanilla', 'other', 'amber'])
        expect(JSON.parse(await readFile(join(dir, 'order.json'), 'utf8')).Ids).toEqual(['vanilla', 'other', 'amber'])
        const ordered = run(
            home,
            ['--mods', dir],
            'mod list\nmod lookup ItemTemplate AMBER:MEDAL\nmod lookup ItemTemplate other:medal\n0\n'
        )
        expect(ordered.status, ordered.stderr).toBe(0)
        expect(ordered.stdout).toMatch(/other  other[\s\S]+amber  琥珀骑士/)
        expect(ordered.stdout).toContain('itemtemplate:amber:medal  ' + id)
        expect(ordered.stdout).toContain('itemtemplate:other:medal  ' + (Number(id) + 1))
        const registry = join(home, 'kitty-legend-mods.json')
        const saved = await readFile(registry, 'utf8')
        for (const [rows, message] of [
            [[...itemRows, ...itemRows], '重复 Id'],
            [[{Id: 77}], '缺失或类型错误']
        ] as const) {
            await writeFile(join(dir, 'a.zip'), pack('bad', rows))
            const invalid = run(home, ['mod', 'list', '-m', dir])
            expect(invalid.status).toBe(1)
            expect(invalid.stderr).toContain(message)
            expect(await readFile(registry, 'utf8')).toBe(saved)
        }
        expect(await readFile(file, 'utf8')).toBe(before)
        expect(run(home, ['catalog', 'show', '1001']).stdout).not.toContain('琥珀盾击')
    } finally {
        await rm(home, {recursive: true, force: true})
    }
}, 45000)

it('CLI 脚本共享进度, 失败时报告行号并保留执行前的存档', async () => {
    const home = await mkdtemp(join(tmpdir(), 'kitty-script-'))
    try {
        const path = join(game, 'tools/cli/examples/combat-flow.txt')
        const first = run(home, ['scr', 'run', path, '-s', 'ScriptPlay', '-j'])
        expect(first.status, first.stderr).toBe(0)
        expect(JSON.parse(first.stdout).Success).toBe(true)
        const file = join(home, 'kitty-legend.json')
        const before = await readFile(file, 'utf8')
        const failed = join(home, 'failed.txt')
        await writeFile(failed, '# 测试\n\ngm exe sta set 10\ngm exe sta set -1')
        const result = run(home, ['script', 'run', failed, '-s', 'ScriptPlay'])
        expect(result.status).toBe(1)
        expect(result.stderr).toContain('第 4 行')
        expect(await readFile(file, 'utf8')).toBe(before)
    } finally {
        await rm(home, {recursive: true, force: true})
    }
}, 45000)

it('命令行从外部目录编译并运行 TS 入口, 退出时释放实例', async () => {
    const home = await mkdtemp(join(tmpdir(), 'kitty-entry-'))
    try {
        await writeFile(join(home, 'mod.json'), JSON.stringify({id: 'trial', entry: 'logic.ts'}))
        await writeFile(join(home, 'logic.ts'), TEST_MOD_SOURCE)
        const result = run(home, ['-m', home, 'mod', 'list', '--json'])
        expect(result.status, result.stderr).toBe(0)
        expect(JSON.parse(result.stdout).Mods[1]).toMatchObject({Id: 'trial', IsLoaded: true})
        expect(result.stderr).toContain('[trial] 入口验证启动')
        expect(result.stderr).toContain('[trial] 入口验证关闭')
    } finally {
        await rm(home, {recursive: true, force: true})
    }
}, 20000)

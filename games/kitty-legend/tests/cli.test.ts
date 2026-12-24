import {existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {expect, it} from 'vitest'

it('CLI 单次命令和交互模式共用进度, 损坏存档和重复领取不写盘', async () => {
    const home = await mkdtemp(join(tmpdir(), 'kitty-cli-'))
    const file = join(home, 'kitty-legend.json')
    const entry = fileURLToPath(new URL('../../../platform/cli/index.js', import.meta.url))
    function run(args: string[], input = '') {
        return spawnSync(
            process.execPath,
            existsSync(entry)
                ? [entry, 'kitty-legend', ...args]
                : ['--import', 'tsx', fileURLToPath(new URL('../tools/cli/standalone.ts', import.meta.url)), ...args],
            {
                encoding: 'utf8',
                env: {...process.env, MINI_GAMES_HOME: home},
                input,
                timeout: 10000
            }
        )
    }
    try {
        const first = run([], 'save create Play 42\nstarter select 1001\nsave show\n0\n')
        expect(first.status, first.stderr).toBe(0)
        expect(first.stdout).toContain('阵容 12')
        const before = await readFile(file, 'utf8')
        const second = run(['inventory', 'list', '--save', 'Play'])
        expect(second.stdout).toContain('召唤券 × 10')
        expect(second.stdout).toContain('经验胶囊 × 100')
        expect(run(['-s', 'Play', 'starter', 'select', '1002']).status).toBe(1)
        expect(await readFile(file, 'utf8')).toBe(before)
        const gear = run(
            ['-s', 'Play'],
            'eq pre 10001\neq put 1 2\ninv add 10001 8000\ninv add 10004 6\neq up 2\neq up 2\nacc new 10001\nacc put 1 3\n0\n'
        )
        expect(gear.status, gear.stderr).toBe(0)
        expect(run(['-s', 'Play', 'equip', 'list']).stdout).toContain('攻击 +13')
        expect(run(['-s', 'Play', 'accessory', 'list']).stdout).toContain('血核铠')
        const inventory = run(['-s', 'Play'], 'inv add 10006 3\ninv use 10006 2\ninv sub 10006 1\ninv sh 10006\n0\n')
        expect(inventory.stdout).toContain('体力 240')
        expect(inventory.stdout).toContain('体力药剂 × 0')
        const equipped = await readFile(file, 'utf8')
        expect(run(['-s', 'Play', 'equip', 'remove', '2']).status).toBe(1)
        const training = run(['-s', 'Play', 'combat', 'saved', '1', '--json'])
        expect(training.status, training.stderr).toBe(0)
        expect(JSON.parse(training.stdout)).toMatchObject({PlayerWon: true, TickCount: 101})
        expect(await readFile(file, 'utf8')).toBe(equipped)
        await writeFile(file, 'null')
        expect(run(['save', 'create', 'B']).status).toBe(1)
        expect(await readFile(file, 'utf8')).toBe('null')
    } finally {
        await rm(home, {recursive: true, force: true})
    }
}, 45000)

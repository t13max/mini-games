import {spawnSync} from 'node:child_process'
import {readFile, mkdtemp} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import type {RunTowerNodeResp} from '../../gameplay/contracts/TowerContracts.ts'
import type {SaveData} from '../../gameplay/data/Datas.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))
const home = await mkdtemp(join(tmpdir(), 'kitty-parity-'))
const path = join(home, 'kitty-legend.json')

function cli(args: string[], input?: string) {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'cli/standalone.ts', ...args], {
        cwd: root,
        encoding: 'utf8',
        input,
        env: {...process.env, MINI_GAMES_HOME: home},
        maxBuffer: 32 * 1024 * 1024
    })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
}

async function readSlotAsync(): Promise<SaveData> {
    return JSON.parse(await readFile(path, 'utf8')).slots[0]
}

/**
 * 从同一个未生成路线的原版格式存档出发, 分别在 CLI 和网页完成主线战斗.
 */
async function verifyAsync() {
    const setup = [
        'save create Kitty 42',
        'starter select 1001',
        'inv add 10003 100000',
        'u new 1002',
        'u new 1009',
        'u new 1017',
        'u new 1028',
        ...Array.from({length: 5}, (_, index) => 'pro lvl ' + (index + 1) + ' 30'),
        'frm set 100 1 0:1,1:2,2:3,3:4,4:5',
        '0'
    ]
    cli([], setup.join('\n') + '\n')
    const initial = await readSlotAsync()
    assert.equal(initial.UnitMap[5]?.Level, 30)
    cli(['-s', 'Kitty', 'tower', 'generate'])
    const route = (await readSlotAsync()).Tower.NodeIds[0]!
    const result: RunTowerNodeResp = JSON.parse(cli(['-s', 'Kitty', 'tower', 'run', String(route), '--json']))
    const expected = await readSlotAsync()
    const combat = result.Series.Combats[0]!
    assert.equal(combat.PlayerWon, true)
    const server = await preview({
        configFile: join(root, 'vite.config.ts'),
        preview: {host: '127.0.0.1', port: 0, open: false}
    })
    try {
        const browser = await chromium.launch({
            channel: process.env.CHROME_CHANNEL ?? 'chrome',
            args: ['--enable-unsafe-swiftshader']
        })
        try {
            const page = await browser.newPage({isMobile: true, hasTouch: true, viewport: {width: 375, height: 812}})
            const errors: string[] = []
            page.on('pageerror', err => errors.push(err.message))
            await page.goto(server.resolvedUrls!.local[0]!)
            const tap = (name: string) => page.getByRole('button', {name, exact: true}).tap()
            const fit = async () =>
                assert(
                    await page.evaluate(
                        () =>
                            document.documentElement.scrollWidth <= innerWidth &&
                            [...document.querySelectorAll('dialog[open]')].every(d => d.scrollWidth <= d.clientWidth)
                    )
                )
            await tap('设置')
            const settings = page.getByRole('dialog', {name: '游戏设置'})
            await settings.waitFor()
            assert.equal(await settings.locator('input[type=file]').count(), 0)
            assert.equal(await settings.getByLabel('目标帧率').count(), 1)
            await fit()
            await tap('关闭设置')
            await tap('读取存档')
            // 首次打开会异步读取存档. 等列表加载完成再触发文件选择, 避免忙碌期间丢失导入事件.
            await page.locator('input[type=file]:enabled').setInputFiles({
                name: 'Kitty.json',
                mimeType: 'application/json',
                buffer: Buffer.from(JSON.stringify(initial))
            })
            await tap('进入游戏')
            await tap('出发冒险')
            assert.match(await page.getByLabel('副本玩法').innerText(), /主线塔/)
            await tap('生成当前路线')
            await tap('路线 1')
            await fit()
            await tap('战前布阵')
            assert.equal(await page.getByLabel('阵容类型').count(), 0)
            await tap('返回关卡')
            await tap('挑战主线')
            await page.getByRole('dialog', {name: '冒险战斗'}).waitFor()
            await tap('查看结算')
            const replay = page.getByRole('button', {name: /回放第 1 场/})
            const outcome = await replay.innerText()
            assert(outcome.includes('胜利') && outcome.includes(combat.Duration.toFixed(2)), outcome)
            await replay.tap()
            await page.setViewportSize({width: 812, height: 375})
            await tap('暂停')
            await fit()
            await tap('跳过')
            await tap('退出回放')
            await tap('继续冒险')
            await tap('返回主城')
            await tap('主菜单')
            await tap('读取存档')
            const download = page.waitForEvent('download')
            await tap('导出存档')
            const actual: SaveData = JSON.parse(await readFile(await (await download).path(), 'utf8'))
            assert.deepEqual({...actual, UpdateAt: expected.UpdateAt}, expected)
            // 通关第二层后, 验证普通副本的解锁边界和战前布阵返回路径.
            await tap('进入游戏')
            await tap('出发冒险')
            await tap('副本玩法')
            await page.getByRole('button', {name: /玩法 1$/}).tap()
            assert(await page.getByRole('button', {name: '挑战副本'}).isDisabled())
            await page.getByText('需先通关主线第 2 层').waitFor()
            await tap('副本玩法')
            await tap('主线塔 · 玩法 100')
            await tap('生成当前路线')
            await tap('挑战主线')
            await tap('查看结算')
            await tap('继续冒险')
            await tap('副本玩法')
            await page.getByRole('button', {name: /玩法 1$/}).tap()
            await tap('战前布阵')
            await tap('队伍')
            assert.equal(await page.locator('.options button').count(), 1)
            await tap('第 1 队')
            await tap('导入阵容')
            await page.locator('.source').filter({hasText: '主线塔'}).first().tap()
            await tap('保存并返回')
            await tap('挑战副本')
            await page.getByRole('dialog', {name: '冒险战斗'}).waitFor()
            await fit()
            assert.deepEqual(errors, [])
            console.log(home, route, outcome, '随机次数', actual.RandomCount, '下一实例', actual.NextInstanceId)
        } finally {
            await browser.close()
        }
    } finally {
        await server.close()
    }
}
await verifyAsync()

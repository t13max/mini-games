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
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'tools/cli/standalone.ts', ...args], {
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
        'u new 1025',
        'u new 1033',
        'u new 1044',
        'gm execute duplicate 1 8',
        ...Array.from({length: 5}, (_, index) => 'pro lvl ' + (index + 1) + ' 30'),
        'frm set 100 1 0:1,1:2,2:3,3:4,4:5',
        '0'
    ]
    cli([], setup.join('\n') + '\n')
    const initial = await readSlotAsync()
    assert.equal(initial.UnitMap[5]?.Level, 30)
    cli(['-s', 'Kitty', 'formation', 'auto', '100', '1'])
    cli(['-s', 'Kitty', 'tower', 'generate'])
    const route = (await readSlotAsync()).Tower.NodeIds[0]!
    const result: RunTowerNodeResp = JSON.parse(cli(['-s', 'Kitty', 'tower', 'run', String(route), '--json']))
    // 网页继续冒险时自动生成下一层并预览首条路线, CLI 也推进到同一状态再比较存档.
    cli(['-s', 'Kitty', 'tower', 'generate'])
    cli(['-s', 'Kitty', 'tower', 'preview', String((await readSlotAsync()).Tower.NodeIds[0]!)])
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
            const firstRoute = page.getByRole('button', {name: /^路线 1/})
            const secondRoute = page.getByRole('button', {name: /^路线 2/})
            await firstRoute.tap()
            await page.getByLabel('敌方阵容 第 1 队').waitFor()
            await tap('克制建议')
            await page.getByText(/当前阵容 · 5/).waitFor()
            await tap('查看推荐阵容')
            await page.getByText(/本场推荐/).waitFor()
            await tap('关闭')
            assert.notEqual(
                await firstRoute.locator('.bonus').innerText(),
                await secondRoute.locator('.bonus').innerText()
            )
            await fit()
            await tap('己方阵容 第 1 队')
            assert.equal(await page.getByLabel('阵容类型').count(), 0)
            assert.equal(await page.getByRole('region', {name: '可选英雄'}).count(), 0)
            await tap('位置 0')
            await page.getByRole('dialog').getByRole('region', {name: '可选英雄'}).waitFor()
            await tap('关闭')
            await tap('一键布阵')
            await fit()
            await tap('返回关卡')
            await tap('开始挑战 · 0 体力')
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
            await tap('主城')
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
            await tap('金币')
            assert(await page.getByRole('button', {name: /^开始挑战/}).isDisabled())
            await page.getByText('需先通关主线第 2 层').waitFor()
            await tap('副本玩法')
            await tap('主线塔')
            await tap('开始挑战 · 0 体力')
            await tap('查看结算')
            await tap('继续冒险')
            await tap('副本玩法')
            await tap('金币')
            await tap('己方阵容 第 1 队')
            assert.equal(await page.locator('.teams:visible').count(), 0)
            await tap('导入阵容')
            await page.locator('.source').filter({hasText: '主线塔'}).first().tap()
            await tap('返回关卡')
            await page.getByRole('button', {name: /^开始挑战/}).tap()
            await page.getByRole('dialog', {name: '冒险战斗'}).waitFor()
            await fit()
            await tap('查看结算')
            await tap('继续冒险')
            await page.setViewportSize({width: 320, height: 740})
            await tap('副本关卡')
            await tap('第 1 层')
            await tap('满扫荡次数')
            assert.equal(await page.getByLabel('扫荡次数', {exact: true}).inputValue(), '19')
            for (const width of [320, 375, 420]) {
                await page.setViewportSize({width, height: 740})
                assert(
                    await page
                        .locator('.sweep')
                        .evaluate(
                            row =>
                                row.scrollWidth <= row.clientWidth &&
                                row.clientHeight === 36 &&
                                [...row.querySelectorAll('button')].every(
                                    button => button.scrollWidth <= button.clientWidth
                                )
                        )
                )
            }
            await page.getByRole('button', {name: '扫荡 · 114 体力'}).waitFor()
            await page.setViewportSize({width: 320, height: 740})
            await tap('角色')
            await tap('养成')
            await tap('全部转换数量')
            assert.equal(await page.getByLabel('转换数量', {exact: true}).inputValue(), '8')
            assert(
                await page
                    .locator('.line.compact')
                    .evaluateAll(rows => rows.every(row => row.scrollWidth <= row.clientWidth))
            )
            await tap('主城')
            await tap('攻略')
            await tap('查看推荐阵容')
            await page.getByRole('button', {name: '使用阵容', exact: true}).first().tap()
            await page.getByRole('dialog', {name: '冒险攻略'}).waitFor({state: 'hidden'})
            assert.deepEqual(errors, [])
            console.log(home, route, outcome, '随机次数', actual.RandomCount, '下一实例', actual.NextInstanceId)
            await page.close()
            // 用全新网页存档核对短提示和手动升级入口, 不导入测试队.
            const fresh = await browser.newPage({isMobile: true, hasTouch: true, viewport: {width: 375, height: 812}})
            fresh.setDefaultTimeout(10000)
            await fresh.goto(server.resolvedUrls!.local[0]!)
            const click = (name: string) => fresh.getByRole('button', {name, exact: true}).tap()
            await click('新的冒险')
            await fresh.getByLabel('新存档名').fill('开局测试')
            await click('新建存档')
            const starters = fresh.getByRole('group', {name: '开局角色'})
            await starters.waitFor()
            assert.equal(await fresh.locator('canvas').count(), 0)
            assert.equal(
                await starters.evaluate(
                    node => new Set([...node.children].map(child => child.getBoundingClientRect().top)).size
                ),
                2
            )
            await click('确认选择')
            await click('攻略')
            const guide = fresh.getByRole('dialog', {name: '冒险攻略'})
            await guide.getByRole('button', {name: '角色', exact: true}).tap()
            assert.equal(await guide.locator('.faces button').count(), 47)
            await guide.getByLabel('搜索角色').fill('圣盾守护者')
            await guide.locator('.faces button').tap()
            await fresh.getByRole('dialog', {name: '骑士·圣盾守护者'}).getByRole('button', {name: '关闭'}).tap()
            await click('关闭')
            await click('出发冒险')
            await fresh.getByText(/去召唤十连/).waitFor()
            await click('召唤')
            await click('十连召唤')
            await click('收下')
            await click('副本')
            await fresh.getByLabel('敌方阵容 第 1 队').waitFor()
            assert.equal(await fresh.locator('.faces .hero, .faces .empty').count(), 5)
            assert.equal(await fresh.getByText(/一键布阵补齐队伍/).count(), 0)
            await click('己方阵容 第 1 队')
            await click('推荐阵容')
            assert.equal(await fresh.locator('.guide article').count(), 8)
            await click('关闭')
            await click('一键布阵')
            await click('返回关卡')
            await fresh.locator('.allies .level').nth(4).waitFor()
            assert.equal(await fresh.getByText(/逐个升到 Lv.5/).count(), 0)
            assert.deepEqual(await fresh.locator('.allies .level').allTextContents(), Array(5).fill('Lv.1'))
            await click('角色')
            await click('养成')
            const target = fresh.getByLabel('目标等级', {exact: true})
            await target.waitFor()
            await click('增加目标等级')
            assert.equal(await target.inputValue(), '3')
            await click('减少目标等级')
            assert.equal(await target.inputValue(), '2')
            const plus = fresh.getByRole('button', {name: '增加目标等级'})
            await plus.hover()
            await fresh.mouse.down()
            await fresh.waitForFunction(
                () => Number(document.querySelector<HTMLInputElement>('input[aria-label="目标等级"]')?.value) >= 4
            )
            await fresh.mouse.up()
            await click('最大目标等级')
            assert.equal(await target.inputValue(), await target.getAttribute('max'))
            await target.fill('5')
            await click('升级')
            await fresh.getByText('已升级至 Lv.5').waitFor()
            console.log('触控开局提示, 一键布阵和手动升级入口通过')
        } finally {
            await browser.close()
        }
    } finally {
        await server.close()
    }
}
await verifyAsync()

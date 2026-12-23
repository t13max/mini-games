import {catalogTables} from '../../core/template/CatalogTables.ts'
import {createTestArchive} from '../../tests/modFixture.ts'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const units = catalogTables.UnitTemplate
const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL ?? 'chrome',
    args: ['--enable-unsafe-swiftshader']
})
try {
    const server = await preview({preview: {host: '127.0.0.1', port: 0, open: false}})
    try {
        const base = server.resolvedUrls?.local[0]
        assert(base, 'Vite 预览服务未启动')
        const page = await browser.newPage()
        const failures: string[] = []
        page.on('pageerror', error => failures.push(error.message))
        page.on('console', message => {
            if (['error', 'warning'].includes(message.type())) failures.push(message.text().slice(0, 250))
        })
        page.setDefaultTimeout(10000)
        await page.goto(new URL('kitty-legend/', base).href)
        const action = (name: string) => page.getByRole('button', {name, exact: true})
        const idle = () => page.waitForSelector('nav button:first-child:enabled[aria-pressed=true]')
        await action('新的冒险').waitFor()
        assert.equal(await page.locator('canvas').count(), 0)
        await action('开发工具').click()
        // 单独验证存档和菜单时, 无需遍历图鉴的所有角色和试战阵容.
        if (process.argv.includes('--ui-only')) {
            await page.setViewportSize({width: 375, height: 812})
            await idle()
        } else {
            const canvas = page.locator('canvas')
            for (const viewport of [
                {width: 1280, height: 800},
                {width: 375, height: 812}
            ]) {
                await page.setViewportSize(viewport)
                for (const name of units.filter(unit => unit.Id !== 9001).map(unit => unit.Name.split('·')[0]!)) {
                    await idle()
                    assert.match(await page.locator('h1').innerText(), new RegExp(name))
                    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
                    await action('移动').click()
                    assert.equal(await action('移动').getAttribute('aria-pressed'), 'true')
                    for (const motion of ['攻击', '受击']) {
                        await action(motion).click()
                        assert.equal(await action(motion).getAttribute('aria-pressed'), 'true')
                        await idle()
                    }
                    await action('死亡').click()
                    await page.waitForTimeout(1300)
                    assert.equal(await action('死亡').getAttribute('aria-pressed'), 'true')
                    const before = await canvas.screenshot()
                    await canvas.press('ArrowRight')
                    assert(!before.equals(await canvas.screenshot()), '旋转后画面未变化')
                    await action('待机').click()
                    await idle()
                    console.log(viewport.width, name, '动作和布局通过')
                    await action('下一个角色').click()
                }
            }
            await idle()
            await action('试战').click()
            const arena = page.getByRole('dialog', {name: '独立试战'})
            await action('暂停').click()
            const at = await arena.locator('time').innerText()
            await action('1×').click()
            await page.waitForTimeout(250)
            assert.equal(await arena.locator('time').innerText(), at)
            await action('继续').click()
            await arena.getByText('胜利', {exact: true}).waitFor({timeout: 20000})
            assert.match(await arena.innerText(), /0 \/ 200/)
            assert.equal(await arena.locator('time').innerText(), '8.57 秒')
            await action('重播').click()
            await action('暂停').click()
            assert.match(await arena.innerText(), /200 \/ 200/)
            for (const [value, size, duration] of [
                ['pair', 2, '10.60'],
                ['melee', 3, '14.83'],
                ['ranged', 3, '29.80'],
                ['marks', 3, '26.37'],
                ['ult', 3, '22.60'],
                ['storm', 3, '14.77'],
                ['clash', 3, '24.27'],
                ['ambush', 3, '17.33'],
                ['revive', 3, '23.33'],
                ['vow', 3, '22.70'],
                ['power2', 3, '22.40'],
                ['formation2', 3, '20.40'],
                ['armory', 3, '18.90'],
                ['thorns', 3, '19.17'],
                ['aegis', 3, '26.60'],
                ['army', 5, '14.10']
            ] as const) {
                await page.getByLabel('试战阵容').selectOption(value)
                await action('暂停').waitFor()
                if (
                    [
                        'ult',
                        'storm',
                        'clash',
                        'ambush',
                        'revive',
                        'vow',
                        'power2',
                        'formation2',
                        'armory',
                        'thorns',
                        'aegis'
                    ].includes(value)
                ) {
                    assert.equal(await arena.locator('.energy').count(), 6)
                    await arena.locator('.casting').first().waitFor({timeout: 30000})
                }
                if (value === 'vow') await arena.getByText('分担', {exact: true}).first().waitFor({timeout: 45000})
                if (value === 'revive') await arena.getByText('复活', {exact: true}).waitFor({timeout: 45000})
                const lost = value === 'formation2'
                await arena.getByText(lost ? '落败' : '胜利', {exact: true}).waitFor({timeout: 60000})
                assert.equal(await arena.locator('time').innerText(), duration + ' 秒')
                assert.equal(await arena.locator('.field .meter').count(), size * 2)
                assert.equal(
                    await arena
                        .locator('.teams strong')
                        .nth(lost ? 0 : 1)
                        .innerText(),
                    (lost ? '我方' : '敌方') + ' 0 / ' + size
                )
                assert(await arena.evaluate(node => node.scrollWidth <= node.clientWidth))
                console.log(value, '试战切换和结算通过')
            }
            await action('退出试战').click()
            await arena.waitFor({state: 'detached'})
            console.log('试战暂停, 倍速, 结算和重播通过')
        }
        await action('主菜单').click()
        await action('新的冒险').click()
        await page.getByLabel('新存档名').fill('测试档')
        await action('新建存档').click()
        await page.getByLabel('开局角色', {exact: true}).waitFor()
        await page.waitForSelector('select[aria-label="开局角色"]:enabled')
        await page.reload()
        await action('继续游戏').click()
        const starter = page.getByLabel('开局角色', {exact: true})
        async function checkSkillIconsAsync(unitId: number) {
            const skills = units.find(row => row.Id === unitId)!.Skills
            const icons = page.locator('.skill-icon')
            assert.equal(await icons.count(), skills.length)
            for (const [index, id] of skills.entries()) {
                const src = await icons.nth(index).evaluate(async (img: HTMLImageElement) => {
                    await img.decode()
                    return img.currentSrc
                })
                assert(src.includes('/' + id + '-'), src)
            }
        }
        await starter.selectOption({index: 1})
        await checkSkillIconsAsync(1002)
        await starter.selectOption({index: 0})
        await page.waitForSelector('select[aria-label="开局角色"]:enabled')
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await action('确认选择').click()
        await action('背包').click()
        const panel = page.locator('#app')
        await panel.getByText('召唤券 × 10').waitFor()
        await page.reload()
        await action('继续游戏').click()
        await action('背包').click()
        await panel.getByText('经验胶囊 × 100').waitFor()
        await action('养成').click()
        assert.match(await panel.innerText(), /战力/)
        assert.equal(await panel.locator('summary .hero img').count(), 1)
        await checkSkillIconsAsync(1001)
        assert.equal(await panel.getByText('GM 养成测试').count(), 0)
        await action('升级').click()
        await panel.getByText('已升级至 Lv.2').waitFor()
        await action('主菜单').click()
        await action('开发工具').click()
        await action('GM 工具').click()
        await panel.getByText('GM 养成测试').click()
        await page.getByLabel('角色模板').selectOption('1002')
        await action('创建角色').click()
        await panel.getByText('已创建角色 #2').waitFor()
        await panel.getByText('GM 测试工具').click()
        async function readIconsAsync(selector: string) {
            return page.locator(selector).evaluateAll(async images => {
                const sources = []
                for (const image of images) {
                    const icon = image as HTMLImageElement
                    await icon.decode()
                    sources.push(icon.currentSrc)
                }
                return sources
            })
        }
        const gearIcons = await readIconsAsync('.row img:has(+ select)')
        assert.equal(gearIcons.length, 2)
        assert.notEqual(gearIcons[0], gearIcons[1])
        for (const name of ['体力药剂 +1', '预设词条', '发放饰品']) await action(name).click()
        await action('返回预览').click()
        await action('主菜单').click()
        await action('继续游戏').click()
        await action('召唤').click()
        await page
            .locator('.wallet img')
            .first()
            .evaluate(async node => {
                if (!(node instanceof HTMLImageElement)) throw Error('资源栏没有道具图片')
                await node.decode()
                if (!node.src.includes('10002-')) throw Error('召唤券图标与道具编号不一致')
            })
        await action('十连召唤').click()
        const rewards = page.getByRole('dialog', {name: '召唤结果'})
        await rewards.waitFor()
        assert.equal(await rewards.locator('.hero').count(), 10)
        assert.match(await rewards.innerText(), /召唤券 × 10/)
        assert(await rewards.evaluate(node => node.scrollWidth <= node.clientWidth))
        await action('收下').click()
        await panel.getByText('累计 10').waitFor()
        await action('合成').click()
        await action('一键选择').click()
        assert(await action('确认合成').isDisabled())
        await panel
            .getByText(/等级不足/)
            .first()
            .waitFor()
        await action('布阵').click()
        assert.equal(await panel.locator('.rank').first().locator('button').count(), 2)
        assert.equal(await panel.locator('.rank').last().locator('button').count(), 3)
        await action('位置 1').click()
        await action('上阵角色 1').click()
        assert.equal(await panel.locator('.board .hero').count(), 1)
        await action('位置 0').click()
        await action('上阵角色 1').click()
        await action('位置 1').click()
        await action('上阵角色 2').click()
        assert.equal(await panel.locator('.board .hero').count(), 2)
        await action('位置 1').dragTo(action('位置 4'))
        assert.equal(await action('位置 4').locator('.hero').count(), 1)
        await action('位置 4').dragTo(action('位置 1'))
        assert.equal(await action('位置 1').locator('.hero').count(), 1)
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert(await action('队伍试战').isDisabled())
        await action('保存阵容').click()
        await panel.getByText('已保存第 1 队').waitFor()
        await page.getByLabel('队伍', {exact: true}).selectOption('2')
        assert(await action('上阵角色 1').isDisabled())
        assert(await action('上阵角色 2').isDisabled())
        await page.getByLabel('队伍', {exact: true}).selectOption('1')
        await action('队伍试战').click()
        await page.locator('.field .meter:visible').first().waitFor()
        await action('跳过欢呼').waitFor({timeout: 30000})
        assert.equal(await page.locator('.field .meter.enemy:visible').count(), 0)
        assert((await page.locator('.field .meter:visible').count()) > 0)
        await page.getByText('胜利', {exact: true}).waitFor({timeout: 30000})
        await action('退出试战').click()
        await action('背包').click()
        assert.deepEqual(await readIconsAsync('.bag p:has(small) img'), gearIcons)
        await action('使用').click()
        await panel
            .locator('.status')
            .getByText(/体力 180/)
            .waitFor()
        await action('装备').click()
        assert.deepEqual(await readIconsAsync('.gear b img'), gearIcons)
        await action('穿戴').click()
        await action('强化').click()
        await panel.getByText('强化材料不足').waitFor()
        await action('主菜单').click()
        await action('开发工具').click()
        await action('GM 工具').click()
        await panel.getByText('GM 测试工具').click()
        for (const name of ['金币 +63000', '强化石 +30']) await action(name).click()
        await action('返回预览').click()
        await action('主菜单').click()
        await action('继续游戏').click()
        await action('装备').click()
        for (const name of ['强化', '强化', '佩戴']) await action(name).click()
        await action('卸下饰品').waitFor()
        await page.reload()
        await action('继续游戏').click()
        await action('布阵').click()
        assert.equal(await action('位置 1').locator('.hero').count(), 1)
        assert.match(await action('上阵角色 2').innerText(), /第 1 队/)
        await action('装备').click()
        await panel.getByText(/嗜血之握 \+2/).waitFor()
        await action('背包').click()
        await panel.getByText('金币 × 55000').waitFor()
        await panel.getByText('强化石 × 24').waitFor()
        await action('装备').click()
        await action('配装试战').click()
        await action('跳过欢呼').click({timeout: 30000})
        await page.getByText('胜利', {exact: true}).waitFor({timeout: 30000})
        await action('退出试战').click()
        await action('卸下饰品').click()
        await action('卸下').click()
        await action('穿戴').waitFor()
        await action('返回主城').click()
        await action('领取签到').click()
        await panel.getByText(/签到成功/).waitFor()
        await action('商店').click()
        const shop = page.getByRole('region', {name: '每日商店'})
        assert(await shop.evaluate(el => el.scrollWidth <= el.clientWidth))
        assert.equal(await action('领取签到').count(), 0)
        await shop.getByRole('button', {name: /^购买槽位 1 /}).click()
        await panel.getByText(/购买成功/).waitFor()
        await action('刷新 · 1000 金币').click()
        await panel.getByText('已刷新商店').waitFor()
        page.once('dialog', dialog => dialog.accept())
        await action('返回主城').click()
        await action('下一天').click()
        await panel.getByText('已进入第 2 天，体力重置为 120').waitFor()
        await action('领取签到').waitFor()
        await action('商店').click()
        await action('模拟充值').click()
        await action('模拟 30 元').click()
        await panel.getByText(/模拟充值成功，订单 #1/).waitFor()
        await action('礼包').click()
        await action('购买新手礼包').click()
        await panel.getByText(/订单 #2/).waitFor()
        await action('副本').click()
        await page.getByLabel('副本玩法').selectOption('1')
        await page.getByLabel('副本关卡').selectOption('10005')
        await action('预览固定敌阵').click()
        await panel.getByText(/第 3 场 ·/).waitFor()
        const challenge = page.getByRole('region', {name: '副本敌阵'})
        const enemies = await challenge.innerText()
        await page.reload()
        await action('继续游戏').click()
        await action('商店').click()
        await action('购买记录').click()
        await panel.getByText('#2 · 礼包').waitFor()
        await action('关闭记录').click()
        await action('背包').click()
        await panel.getByText('钻石 × 30', {exact: true}).waitFor()
        await action('副本').click()
        await page.getByLabel('副本玩法').selectOption('1')
        await page.getByLabel('副本关卡').selectOption('10005')
        await action('预览固定敌阵').click()
        await panel.getByText(/第 3 场 ·/).waitFor()
        assert.equal(await challenge.innerText(), enemies)
        await page.getByLabel('副本玩法').selectOption('100')
        await action('生成当前路线').click()
        await action('挑战主线').click()
        await action('查看结算').click()
        await page.getByRole('button', {name: /回放第 1 场/}).click()
        const playback = page.getByRole('dialog', {name: '战斗回放'})
        await playback.getByText('1×').click({timeout: 30000})
        await playback.getByText(/^(胜利|落败|超时)$/).waitFor({timeout: 30000})
        await action('退出回放').click()
        await panel.getByText(/体力 120/).waitFor()
        await action('返回主城').click()
        await action('主菜单').click()
        await action('新的冒险').click()
        await page.getByLabel('新存档名').fill('第二档')
        await action('新建存档').click()
        await page.waitForSelector('select[aria-label="开局角色"]:enabled')
        await action('主菜单').click()
        await action('读取存档').click()
        await page.getByLabel('选择存档').selectOption('测试档')
        await panel.getByText(/第 2 天/).waitFor()
        assert.equal(await action('养成').count(), 0)
        await action('进入游戏').click()
        await action('出发冒险').waitFor()
        await action('主菜单').click()
        await action('读取存档').click()
        await page.getByLabel('选择存档').selectOption('第二档')
        await panel.getByText('尚未选择初始角色').waitFor()
        await action('主菜单').click()
        await page.reload()
        await action('继续游戏').click()
        await action('出发冒险').waitFor()
        await action('主菜单').click()
        console.log('IndexedDB 建档, 选角, 多存档切换和刷新续玩通过')
        await action('Mod').click()
        await page
            .getByLabel('选择 ZIP')
            .setInputFiles({name: 'data.zip', mimeType: 'application/zip', buffer: Buffer.from(createTestArchive())})
        await action('导入并启用').click()
        await page.getByRole('dialog').waitFor({state: 'hidden'})
        await page.reload()
        await action('新的冒险').click()
        await page.getByLabel('新存档名').fill('扩展档')
        await action('新建存档').click()
        await page.getByText('琥珀盾击', {exact: true}).waitFor()
        await action('主菜单').click()
        await action('读取存档').click()
        await page.getByLabel('选择存档').waitFor()
        assert.equal(await page.getByRole('option', {name: '测试档'}).count(), 0)
        await action('主菜单').click()
        await action('Mod').click()
        await action('切回原版').click()
        await action('继续游戏').click()
        await action('背包').click()
        await panel.getByText('经验胶囊 × 99').waitFor()
        await action('主菜单').click()
        await action('Mod').click()
        await action('启用已安装的 Mod').click()
        await action('继续游戏').click()
        await page.getByText('琥珀盾击', {exact: true}).waitFor()
        console.log('网页 Mod 导入, 重启, 存档隔离和重新启用通过')
        assert.deepEqual(failures, [])
    } finally {
        await server.close()
    }
} finally {
    await browser.close()
}

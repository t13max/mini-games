import {version} from '../../package.json'
import {getVanillaTables} from '../../gameplay/template/TemplateManager.ts'
import {strToU8, zipSync} from 'fflate'
import {createTestArchive, TEST_MOD_SOURCE} from '../../tests/modFixture.ts'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const units = getVanillaTables().UnitTemplate
const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL ?? 'chrome',
    args: ['--enable-unsafe-swiftshader']
})
try {
    const server = await preview({preview: {host: '127.0.0.1', port: 0, open: false}})
    try {
        const lobby = server.resolvedUrls?.local[0]
        assert(lobby, 'Vite 预览服务未启动')
        const base = new URL('kitty-legend/', lobby).href
        const page = await browser.newPage()
        const failures: string[] = []
        page.on('pageerror', error => failures.push(error.message))
        page.on('console', message => {
            if (['error', 'warning'].includes(message.type())) failures.push(message.text().slice(0, 250))
        })
        page.setDefaultTimeout(10000)
        await page.goto(new URL('?desktop=1', base).href)
        await page.locator('html.subdued .menu').waitFor()
        assert.equal(
            await page.locator('body').evaluate(node => getComputedStyle(node).backgroundColor),
            'rgb(9, 9, 9)'
        )
        assert.equal(
            await page
                .locator('.menu button')
                .first()
                .evaluate(node => getComputedStyle(node).color),
            'rgb(242, 242, 242)'
        )
        await page.goto(base)
        const action = (name: string) => page.getByRole('button', {name, exact: true})
        const idle = () =>
            page.waitForSelector('nav[aria-label=角色动作] button:first-child:enabled[aria-pressed=true]')
        await action('新的冒险').waitFor()
        assert.equal(await page.locator('html.monochrome').count(), 0)
        const versionLabel = page.getByText('v' + version, {exact: true})
        for (const width of [375, 1280]) {
            await page.setViewportSize({width, height: 800})
            const box = await versionLabel.boundingBox()
            assert(
                box && box.x > width / 2 && box.y > 400 && box.x + box.width <= width && box.y + box.height <= 800,
                '主菜单版本号超出可视区域'
            )
        }
        assert.equal(await page.locator('canvas').count(), 0)
        {
            const archive = zipSync({
                'mod.json': strToU8(JSON.stringify({id: 'trial', entry: 'logic.ts'})),
                'logic.ts': strToU8(TEST_MOD_SOURCE)
            })
            await action('Mod').click()
            await page
                .getByLabel('选择 ZIP')
                .setInputFiles({name: 'trial.zip', mimeType: 'application/zip', buffer: Buffer.from(archive)})
            const started = page.waitForEvent('console', message => message.text().includes('[trial] 入口验证启动'))
            await Promise.all([started, action('导入并启用').click()])
            await page.getByRole('dialog').waitFor({state: 'hidden'})
            await action('Mod').click()
            const stopped = page.waitForEvent('console', message => message.text().includes('[trial] 入口验证关闭'))
            await Promise.all([stopped, action('切回原版').click()])
            assert.deepEqual(failures, [])
            console.log('网页 TS 入口编译, 加载与卸载通过')
        }
        await action('开发工具').click()
        // 单独验证存档和菜单时, 无需遍历图鉴的所有角色和试战阵容.
        if (process.argv.includes('--ui-only')) {
            await page.setViewportSize({width: 375, height: 812})
            await idle()
        } else {
            await action('场景预览').click()
            const scenes = page.getByLabel('战斗场景', {exact: true})
            for (const value of ['2', '3', '4', '1']) {
                await scenes.selectOption(value)
                await page.locator('.stage span').waitFor({state: 'hidden'})
            }
            await action('特效预览').click()
            await action('播放特效').waitFor()
            assert((await page.getByLabel('选择特效').locator('option').count()) >= 70)
            await action('播放特效').click()
            await action('动画与皮肤').click()
            const canvas = page.locator('canvas')
            for (const viewport of [
                {width: 1280, height: 800},
                {width: 375, height: 812}
            ]) {
                await page.setViewportSize(viewport)
                for (const name of units.filter(unit => unit.Id !== 9001).map(unit => unit.Name.split('·')[0]!)) {
                    await idle()
                    assert.match(
                        await page.getByLabel('选择预览角色').locator('option:checked').innerText(),
                        new RegExp(name)
                    )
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
            const enemyMeter = arena.locator('.meter.enemy')
            assert.equal(await enemyMeter.getAttribute('aria-valuenow'), '0')
            assert.equal(await arena.locator('.energy').count(), 0)
            assert.equal(await arena.locator('.hero .energyBar, .hero small').count(), 0)
            assert.equal(await arena.locator('time').innerText(), '8.57 秒')
            await action('重播').click()
            await action('暂停').click()
            assert.equal(await enemyMeter.getAttribute('aria-valuenow'), await enemyMeter.getAttribute('aria-valuemax'))
            for (const [value, size, duration] of [
                ['pair', 2, '10.60'],
                ['melee', 3, '16.30'],
                ['ranged', 3, '29.80'],
                ['marks', 3, '23.73'],
                ['ult', 3, '19.70'],
                ['storm', 3, '14.60'],
                ['clash', 3, '25.20'],
                ['ambush', 3, '18.27'],
                ['revive', 3, '25.50'],
                ['vow', 3, '40.80'],
                ['power2', 3, '16.17'],
                ['formation2', 3, '17.77'],
                ['armory', 3, '17.47'],
                ['thorns', 3, '19.30'],
                ['aegis', 3, '22.10'],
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
                    assert.equal(
                        await arena.locator('.energy').count(),
                        value === 'ult' ? 4 : value === 'storm' ? 5 : 6
                    )
                    await arena.locator('.casting').first().waitFor({timeout: 30000})
                    if (value === 'ult')
                        await arena.locator('.meter:has(.casting) .energy').first().waitFor({state: 'hidden'})
                }
                if (value === 'vow') await arena.getByText('分担', {exact: true}).first().waitFor({timeout: 45000})
                if (value === 'revive') await arena.getByText('复活', {exact: true}).waitFor({timeout: 45000})
                const lost = ['formation2', 'clash', 'revive'].includes(value)
                await arena.getByText(lost ? '落败' : '胜利', {exact: true}).waitFor({timeout: 60000})
                assert.equal(await arena.locator('time').innerText(), duration + ' 秒')
                assert.equal(await arena.locator('.field .meter').count(), size * 2)
                assert.equal(await arena.locator('.teams').count(), 0)
                assert.equal(
                    await arena.locator(lost ? '.meter:not(.enemy):visible' : '.meter.enemy:visible').count(),
                    0
                )
                assert(await arena.evaluate(node => node.scrollWidth <= node.clientWidth))
                console.log(value, '试战切换和结算通过')
            }
            await page.getByLabel('试战阵容').selectOption('parade')
            const toys = arena.locator('.summon:visible').filter({hasText: '玩具兵'})
            await toys.nth(3).waitFor({timeout: 30000})
            assert.equal(await toys.count(), 4)
            await action('退出试战').click()
            await arena.waitFor({state: 'detached'})
            console.log('试战暂停, 倍速, 结算和重播通过')
        }
        await action('主菜单').click()
        await action('新的冒险').click()
        await page.getByLabel('新存档名').fill('测试档')
        await action('新建存档').click()
        await page.getByLabel('开局角色', {exact: true}).waitFor()
        await page.waitForSelector('[aria-label="开局角色"] button:enabled')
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
        await starter.getByRole('button').nth(1).click()
        assert.equal(await page.locator('canvas').count(), 0)
        assert.equal(
            await starter.evaluate(
                node => new Set([...node.children].map(child => child.getBoundingClientRect().top)).size
            ),
            2
        )
        await checkSkillIconsAsync(1002)
        await starter.getByRole('button').first().click()
        await page.waitForSelector('[aria-label="开局角色"] button:enabled')
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await action('确认选择').click()
        for (const name of ['角色', '角色装备', '养成', '装备', '召唤', '布阵', '合成', '商店', '背包', '副本']) {
            await action(name).click()
            if (name === '副本') await action('副本玩法').waitFor()
            for (const [width, height] of [
                [320, 640],
                [375, 812],
                [390, 844],
                [1280, 720]
            ] as const) {
                await page.setViewportSize({width, height})
                assert(
                    await page
                        .locator('.workshop')
                        .evaluate(
                            node =>
                                document.documentElement.scrollHeight <= innerHeight &&
                                node.scrollHeight <= node.clientHeight &&
                                node.scrollWidth <= node.clientWidth
                        ),
                    name + ' 超出屏幕 ' + width
                )
            }
        }
        await page.setViewportSize({width: 375, height: 812})
        await action('背包').click()
        const panel = page.locator('#app')
        const bagItem = (name: string) => panel.locator('.bag').getByRole('button', {name, exact: true})
        for (let i = 0; i < 4; i++) await action('资源栏').click()
        assert.equal(await action('Gm').count(), 0)
        await action('资源栏').click()
        await page.getByText('Gm 已解锁, 再次点击资源栏打开').waitFor()
        await action('资源栏').click()
        await page.getByLabel('GM 指令').waitFor()
        await action('关闭').click()
        await bagItem('经验胶囊').click()
        await page.getByRole('dialog', {name: '经验胶囊'}).waitFor()
        assert.equal(await action('使用').count(), 0)
        await action('关闭').click()
        await bagItem('召唤券').getByText('10', {exact: true}).waitFor()
        await page.reload()
        await action('继续游戏').click()
        await action('背包').click()
        await bagItem('经验胶囊').getByText('100', {exact: true}).waitFor()
        await action('角色').click()
        assert.match(await panel.innerText(), /战力/)
        assert.equal(await panel.locator('.switcher .hero img').count(), 1)
        const profile = panel.locator('.profile')
        assert.equal(await panel.locator('.attributes b').count(), 6)
        assert.equal(await profile.locator('.switcher .swap').count(), 1)
        assert.doesNotMatch(await profile.innerText(), /切换/)
        await profile.locator('.info').click()
        assert.equal(await page.getByRole('dialog', {name: '选择角色'}).count(), 0)
        const beforeUpgrade = await panel.locator('.attributes').innerText()
        for (const width of [320, 375, 768]) {
            await page.setViewportSize({width, height: 812})
            assert(await profile.evaluate(node => node.scrollWidth <= node.clientWidth))
            assert(
                await profile.locator('.face').evaluate(node => {
                    const face = node.getBoundingClientRect()
                    const level = node.querySelector('.level')!.getBoundingClientRect()
                    return level.right <= face.right && face.right - level.right < 8 && level.bottom <= face.bottom
                })
            )
            assert(
                await panel
                    .locator('.attributes span')
                    .evaluateAll(rows => rows.every(row => row.scrollWidth <= row.clientWidth))
            )
            await action('养成').click()
            assert(
                await panel.locator('.upgrade-cost').evaluate(node => {
                    const line = node.parentElement!.getBoundingClientRect()
                    const button = node.nextElementSibling!.getBoundingClientRect()
                    const cost = node.querySelector('.inspect')!.getBoundingClientRect()
                    return Math.abs(button.right - line.right) < 1 && cost.right <= button.left
                })
            )
            await action('属性').click()
        }
        await page.setViewportSize({width: 375, height: 812})
        await checkSkillIconsAsync(1001)
        const workshop = panel.locator('.workshop')
        const height = await workshop.evaluate(node => node.scrollHeight)
        await panel.locator('.ability').first().click()
        await page.getByRole('dialog', {name: '技能详情'}).waitFor()
        assert.equal(await workshop.evaluate(node => node.scrollHeight), height)
        await action('关闭').click()
        await action('养成').click()
        assert.equal(await panel.getByText('GM 养成测试').count(), 0)
        const cost = panel.locator('.line .inspect').first()
        const required = getVanillaTables().PromotionTemplate.find(row => row.Level === 2)!.CostCount
        assert.equal(await cost.innerText(), '100/' + required)
        await cost.click()
        await page.getByRole('dialog', {name: '经验胶囊'}).waitFor()
        await action('关闭').click()
        await panel.locator('.switcher').click()
        assert.doesNotMatch(await page.getByRole('dialog', {name: '选择角色'}).innerText(), /#\d+/)
        await action('关闭').click()
        await action('升级').click()
        await panel.getByText('已升级至 Lv.2').waitFor()
        await action('属性').click()
        assert.notEqual(await panel.locator('.attributes').innerText(), beforeUpgrade)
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
        await page.getByLabel('饰品模板').selectOption('10002')
        const gearIcons = await readIconsAsync('.row img:has(+ select)')
        assert.equal(gearIcons.length, 2)
        assert.notEqual(gearIcons[0], gearIcons[1])
        for (const name of ['体力药剂 +1', '预设词条', '发放饰品']) await action(name).click()
        await action('返回预览').click()
        await action('主菜单').click()
        await action('继续游戏').click()
        await action('召唤').click()
        await page
            .locator('.offer .inspect img')
            .first()
            .evaluate(async node => {
                if (!(node instanceof HTMLImageElement)) throw Error('资源栏没有道具图片')
                await node.decode()
                if (!node.src.includes('10002-')) throw Error('召唤券图标与道具编号不一致')
            })
        await panel.locator('.offer .inspect').first().click()
        await page.getByRole('dialog', {name: '召唤券'}).waitFor()
        await action('关闭').click()
        await action('十连召唤').click()
        const rewards = page.getByRole('dialog', {name: '召唤结果'})
        await rewards.waitFor()
        assert.equal(await rewards.locator('.hero').count(), 10)
        assert.doesNotMatch(await rewards.innerText(), /消耗|剩余/)
        await rewards.locator('.offer .amount').waitFor()
        assert(await rewards.evaluate(node => node.scrollWidth <= node.clientWidth))
        await action('收下').click()
        await action('召唤说明').click()
        await page.getByText(/本卡池累计召唤 10 次/).waitFor()
        await action('关闭').click()
        await action('卡池预览').click()
        await action('关闭').click()
        await action('合成').click()
        const recipe = getVanillaTables().ComposeTemplate[0]!
        const materials = panel.locator('.materials')
        assert.deepEqual(
            await materials.locator('.level').allInnerTexts(),
            recipe.CostUnitIds.map(() => 'Lv.' + recipe.RequiredLevel)
        )
        assert.equal(await panel.locator('.hero > b').count(), 0)
        const readFrameAsync = async () =>
            materials
                .locator('button')
                .first()
                .evaluate(node => {
                    const style = getComputedStyle(node)
                    return [style.borderWidth, style.boxShadow, style.backgroundImage]
                })
        assert.deepEqual(await readFrameAsync(), ['0px', 'none', 'none'])
        await action('设置').click()
        await page.getByLabel('黑白模式').check()
        assert.deepEqual(await readFrameAsync(), ['0px', 'none', 'none'])
        await page.getByLabel('黑白模式').uncheck()
        await action('关闭设置').click()
        assert.deepEqual(await readFrameAsync(), ['0px', 'none', 'none'])
        assert((await materials.locator('.level.short').count()) > 0)
        await action('选择合成目标').click()
        const targets = page.getByRole('dialog', {name: '合成目标'})
        assert.equal(await targets.locator('.hero > b').count(), 0)
        await targets.getByRole('button', {name: '关闭'}).click()
        await action('一键选择').click()
        assert(await action('确认合成').isDisabled())
        await materials.locator('.level.short').first().waitFor()
        await action('布阵').click()
        async function checkFormationLayoutAsync() {
            const list = panel.getByRole('region', {name: '可选英雄'})
            await list.waitFor()
            assert(
                await list.evaluate(node => {
                    const workshop = node.closest('.workshop')!
                    return (
                        getComputedStyle(node).overflowY === 'auto' &&
                        node.clientHeight > 0 &&
                        workshop.scrollHeight <= workshop.clientHeight &&
                        node.getBoundingClientRect().bottom <= workshop.getBoundingClientRect().bottom
                    )
                })
            )
        }
        await checkFormationLayoutAsync()
        assert.doesNotMatch(await panel.locator('.board').innerText(), /敌方/)
        await action('上阵角色 1').waitFor()
        assert.deepEqual(await panel.locator('.choices .teams button').allInnerTexts(), ['1', '2', '3'])
        await panel.locator('.choices').getByText('导入阵容').waitFor()
        const sizes = await panel
            .locator('.rank button')
            .evaluateAll(nodes => nodes.map(node => [node.clientWidth, node.clientHeight].join('x')))
        assert.equal(new Set(sizes).size, 1)
        assert.equal(await panel.locator('.rank').first().locator('button').count(), 2)
        assert.equal(await panel.locator('.rank').last().locator('button').count(), 3)
        await action('位置 1').click()
        await action('上阵角色 1').click()
        await panel.locator('.board .hero').waitFor({state: 'detached'})
        await action('位置 0').click()
        await action('上阵角色 1').click()
        await action('位置 1').click()
        await action('上阵角色 2').click()
        await action('位置 1').locator('.hero').waitFor()
        assert.equal(await panel.locator('.board .hero').count(), 2)
        await action('位置 1').dragTo(action('位置 4'))
        await action('位置 4').locator('.hero').waitFor()
        await action('位置 4').dragTo(action('位置 1'))
        await action('位置 1').locator('.hero').waitFor()
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert.equal(await action('队伍试战').count(), 0)
        assert.equal(await action('保存阵容').count(), 0)
        await action('第 2 队').click()
        await action('位置 0').click()
        assert(await action('上阵角色 1').isDisabled())
        assert(await action('上阵角色 2').isDisabled())
        await action('第 1 队').click()
        assert.equal(await panel.locator('.board .hero').count(), 2)
        await action('背包').click()
        const category = (name: string) => panel.locator('.categories button').filter({hasText: name})
        await category('装备').click()
        const equipmentIcons = await readIconsAsync('.gear-bag img')
        await category('饰品').click()
        assert.deepEqual([...equipmentIcons, ...(await readIconsAsync('.gear-bag img'))], gearIcons)
        await category('道具').click()
        assert.equal(await action('使用').count(), 0)
        await bagItem('体力药剂').click()
        await action('使用').click()
        await panel.locator('[aria-label=体力]').filter({hasText: '180'}).waitFor()
        await action('角色').click()
        await action('角色装备').click()
        assert.equal(await panel.locator('.slots button').count(), 8)
        assert(
            await panel.locator('.slots').evaluate(node => {
                const bottom = node.closest('.workshop')!.getBoundingClientRect().bottom
                const gap = bottom - node.getBoundingClientRect().bottom
                return gap >= 0 && gap < 24
            })
        )
        await action('握').click()
        assert.deepEqual(await readIconsAsync('.gear b img'), gearIcons.slice(0, 1))
        await action('穿戴').click()
        await panel.locator('.slots img').first().waitFor()
        assert.deepEqual(await readIconsAsync('.slots img'), gearIcons.slice(0, 1))
        await action('装备').click()
        assert.deepEqual(await readIconsAsync('.hero-grid img'), gearIcons)
        await action('按套装筛选').click()
        await action('嗜血').click()
        assert.equal(await panel.locator('.hero-grid button').count(), 1)
        await action('强化').click()
        await action('确认强化').click()
        await panel.getByText('强化材料不足').waitFor()
        assert.equal(await page.getByRole('dialog').count(), 0)
        await action('主菜单').click()
        await action('开发工具').click()
        await action('GM 工具').click()
        await panel.getByText('GM 测试工具').click()
        for (const name of ['金币 +63000', '强化石 +30', '体力药剂 +1']) await action(name).click()
        await action('返回预览').click()
        await action('主菜单').click()
        await action('继续游戏').click()
        await action('装备').click()
        for (const name of [
            '强化',
            '确认强化',
            '强化',
            '确认强化',
            '按部位筛选',
            '饰品',
            '角色',
            '角色装备',
            '饰品 1',
            '佩戴'
        ])
            await action(name).click()
        await action('饰品 1').locator('img').waitFor()
        await page.reload()
        await action('继续游戏').click()
        await action('布阵').click()
        await action('位置 1').locator('.hero').waitFor()
        await action('位置 0').click()
        assert(
            await action('上阵角色 2')
                .locator('.face')
                .evaluate(node => getComputedStyle(node).filter.includes('grayscale'))
        )
        assert.match(await action('上阵角色 2').innerText(), /第 1 队/)
        await action('装备').click()
        await panel.getByText(/嗜血之握 \+2/).waitFor()
        await action('背包').click()
        for (const name of ['装备', '饰品']) {
            await category(name).click()
            assert.deepEqual(await panel.locator('.gear-bag .item-card .worn').allInnerTexts(), ['E'])
        }
        await category('道具').click()
        for (const width of [320, 375, 390, 430, 768]) {
            await page.setViewportSize({width, height: 812})
            const layout = await panel.locator('.bag').evaluate(node => {
                const first = node.firstElementChild!.getBoundingClientRect()
                return {
                    width: node.clientWidth,
                    columns: getComputedStyle(node).gridTemplateColumns.split(' ').length,
                    offset:
                        first.left -
                        node.getBoundingClientRect().left -
                        (parseFloat(getComputedStyle(node).gridTemplateColumns) - first.width) / 2,
                    count: [...node.children].filter(child => child.getBoundingClientRect().top === first.top).length
                }
            })
            // 竖屏容器有宽度上限, 五列需要容纳 5 个 72px 格子和 4 个 6px 间隙.
            assert.equal(layout.columns, layout.width >= 384 ? 5 : 4)
            assert(Math.abs(layout.offset) < 1 && layout.count >= 4)
        }
        await page.setViewportSize({width: 375, height: 812})
        await bagItem('金币').getByText('55K', {exact: true}).waitFor()
        await bagItem('强化石').getByText('24', {exact: true}).waitFor()
        await action('角色').click()
        await action('角色装备').click()
        assert.equal(await action('配装试战').count(), 0)
        assert.equal(await panel.locator('.slots .item-card').count(), 8)
        await action('饰品 1').click()
        await action('卸下饰品').click()
        await action('握').click()
        await action('卸下').click()
        await action('握').click()
        await action('穿戴').waitFor()
        await action('关闭').click()
        await action('主城').click()
        await action('领取签到').click()
        await action('已签到').waitFor()
        const sign = page.getByRole('dialog', {name: '签到奖励'})
        await sign.getByText('第 1 天签到成功').waitFor()
        assert.match(await sign.innerText(), /金币\s*×\s*1500/)
        assert.match(await sign.innerText(), /经验胶囊\s*×\s*3/)
        assert.equal(await sign.locator('.issued img').count(), 2)
        assert.match(await sign.evaluate(el => getComputedStyle(el).backgroundImage), /gradient/)
        await action('收下').click()
        assert(await action('已签到').isDisabled())
        await action('商店').click()
        const shop = page.getByRole('region', {name: '每日商店'})
        assert(await shop.evaluate(el => el.scrollWidth <= el.clientWidth))
        assert.equal(await action('领取签到').count(), 0)
        assert.equal(await shop.getByRole('button', {name: '下一页'}).count(), 0)
        await shop.getByRole('button', {name: /^购买槽位 1 /}).click()
        await panel.getByText(/购买成功/).waitFor()
        await action('刷新 · 1000 金币').click()
        await panel.getByText('已刷新商店').waitFor()
        await action('主城').click()
        await action('下一天').click()
        const nextDay = page.getByRole('dialog', {name: '下一天'})
        await nextDay.getByText(/进入第 2 天/).waitFor()
        assert.doesNotMatch(await nextDay.innerText(), /还没签到/)
        assert.match(await nextDay.evaluate(el => getComputedStyle(el).backgroundImage), /gradient/)
        await nextDay.getByRole('button', {name: '取消'}).click()
        await action('已签到').waitFor()
        await action('下一天').click()
        await action('确认换日').click()
        await panel.getByText('已进入第 2 天，体力重置为 120').waitFor()
        await action('领取签到').waitFor()
        await action('下一天').click()
        await nextDay.getByText(/今天还没签到/).waitFor()
        await page.keyboard.press('Escape')
        await nextDay.waitFor({state: 'hidden'})
        await panel.getByText(/第 2 天 · 战力/).waitFor()
        await action('商店').click()
        await action('模拟充值').click()
        assert.equal(await action('下一页').count(), 0)
        await action('模拟 30 元').click()
        await panel.getByText(/模拟充值成功，订单 #1/).waitFor()
        await action('礼包').click()
        await action('购买新手礼包').click()
        await panel.getByText(/订单 #2/).waitFor()
        await action('副本').click()
        await action('副本玩法').click()
        await page.getByRole('dialog', {name: '副本玩法'}).getByRole('button', {name: '金币', exact: true}).click()
        await action('副本关卡').click()
        await action('第 5 层').click()
        await action('第 3 队').click()
        await panel.getByRole('group', {name: '敌方阵容 第 3 队'}).waitFor()
        assert.doesNotMatch(await panel.innerText(), /敌阵 |每队最多/)
        const challenge = page.getByRole('region', {name: '副本敌阵'})
        const enemies = await challenge.innerText()
        await page.reload()
        await action('继续游戏').click()
        await action('商店').click()
        assert.equal(await action('购买记录').count(), 0)
        await action('模拟充值').click()
        await action('购买记录').click()
        await panel.getByText('#2 · 礼包').waitFor()
        await action('关闭记录').click()
        await action('背包').click()
        await bagItem('钻石').getByText('30', {exact: true}).waitFor()
        await action('副本').click()
        await action('副本玩法').click()
        await page.getByRole('dialog', {name: '副本玩法'}).getByRole('button', {name: '金币', exact: true}).click()
        await action('副本关卡').click()
        await action('第 5 层').click()
        await action('第 3 队').click()
        await panel.getByRole('group', {name: '敌方阵容 第 3 队'}).waitFor()
        assert.doesNotMatch(await panel.innerText(), /敌阵 |每队最多/)
        assert.equal(await challenge.innerText(), enemies)
        const enemyFace = challenge.locator('.faces .face').first()
        await enemyFace.waitFor()
        assert(
            await enemyFace.evaluate(node => {
                const face = node.getBoundingClientRect()
                const star = node.querySelector('small:not(.level)')!.getBoundingClientRect()
                const level = node.querySelector('.level')!.getBoundingClientRect()
                return (
                    star.left - face.left < 6 &&
                    star.top - face.top < 6 &&
                    face.right - level.right < 6 &&
                    face.bottom - level.bottom < 6 &&
                    star.bottom <= level.top
                )
            })
        )
        await action('己方阵容 第 3 队').click()
        await panel.locator('.faces .hero .level').first().waitFor()
        assert.equal(await panel.getByRole('region', {name: '可选英雄'}).count(), 0)
        await action('位置 0').click()
        await page.getByRole('dialog').getByRole('region', {name: '可选英雄'}).waitFor()
        await action('关闭').click()
        assert.equal(await action('阵容类型').count(), 0)
        await action('第 2 队').click()
        await action('返回关卡').click()
        await action('己方阵容 第 2 队').waitFor()
        await action('副本玩法').click()
        await action('主线塔').click()
        await page.getByLabel('敌方阵容 第 1 队').waitFor()
        await action('己方阵容 第 1 队').click()
        await action('导入阵容').click()
        await page.locator('.source').first().click()
        await action('返回关卡').click()
        await action('开始挑战 · 0 体力').click()
        await page.getByRole('dialog', {name: '冒险战斗'}).waitFor()
        if (process.argv.includes('--ui-only')) await action('跳过').click()
        await action('查看结算').click({timeout: 60000})
        await page.getByRole('button', {name: /回放第 1 场/}).click()
        const playback = page.getByRole('dialog', {name: '战斗回放'})
        if (process.argv.includes('--ui-only')) await action('跳过').click()
        else await playback.getByText('1×').click({timeout: 30000})
        await playback.getByText(/^(胜利|落败|超时)$/).waitFor({timeout: 60000})
        await action('退出回放').click()
        await panel.locator('[aria-label=体力]').filter({hasText: '120'}).waitFor()
        await action('主城').click()
        await action('主菜单').click()
        await action('新的冒险').click()
        await page.getByLabel('新存档名').fill('第二档')
        await action('新建存档').click()
        await page.waitForSelector('[aria-label="开局角色"] button:enabled')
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
        await action('删除存档').click()
        const deletion = page.getByRole('dialog', {name: '删除存档'})
        await deletion.getByText('第二档', {exact: true}).waitFor()
        await action('取消').click()
        assert.equal(await page.getByLabel('选择存档').inputValue(), '第二档')
        await action('删除存档').click()
        await action('确认删除').click()
        await panel.getByText(/第 2 天/).waitFor()
        assert.equal(await page.getByLabel('选择存档').locator('option').count(), 1)
        await action('主菜单').click()
        await page.reload()
        await action('继续游戏').click()
        await action('出发冒险').waitFor()
        // 路线奖励随种子变化, 切回原版时对比切换前的实际库存.
        await action('背包').click()
        const capsules = await bagItem('经验胶囊').innerText()
        assert(Number(capsules) >= 99)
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
        assert.equal(await bagItem('经验胶囊').innerText(), capsules)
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

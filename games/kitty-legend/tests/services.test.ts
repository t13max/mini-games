import {parseContent, readContent} from '../gameplay/mod/ModLoader.ts'
import {prepareModsAsync} from '../gameplay/mod/ModManager.ts'
import {getVanillaTables, TemplateManager} from '../gameplay/template/TemplateManager.ts'
import {DailyManager} from '../gameplay/daily/DailyManager.ts'
import {StaminaManager} from '../gameplay/daily/StaminaManager.ts'
import {ItemTemplate} from '../gameplay/template/Templates.ts'
import {SaveManager} from '../gameplay/save/SaveManager.ts'
import {PlayerManager} from '../gameplay/player/PlayerManager.ts'
import {GmManager} from '../gameplay/gm/GmManager.ts'
import {DungeonManager} from '../gameplay/dungeon/DungeonManager.ts'
import '../web/mod/ModDiscovery.ts'
import {expect, it, vi} from 'vitest'
import {GameBootstrap} from '../gameplay/GameBootstrap.ts'
import {GameEventBus} from '../gameplay/event/GameEventBus.ts'
import {FolderFileProvider} from '../cli/storage/FolderFileProvider.ts'
import {ZipFileProvider} from '../framework/io/ZipFileProvider.ts'
import {createTestArchive} from './modFixture.ts'
import {fileURLToPath} from 'node:url'

it('初始化失败后逆序回滚, 关闭异常不跳过先前的服务', () => {
    const calls: string[] = []
    const lifecycle = GameBootstrap.inst()
    const templates = TemplateManager.inst()
    const events = GameEventBus.inst()
    try {
        vi.spyOn(templates, 'initialize').mockImplementation(() => {
            calls.push('a')
        })
        vi.spyOn(events, 'initialize').mockImplementation(() => {
            calls.push('b')
            throw Error('启动失败')
        })
        vi.spyOn(templates, 'shutdown').mockImplementation(() => {
            calls.push('-a')
        })
        vi.spyOn(events, 'shutdown').mockImplementation(() => {
            calls.push('-b')
            throw Error('关闭失败')
        })
        expect(() => lifecycle.initialize()).toThrow(AggregateError)
        lifecycle.shutdown()
        expect(lifecycle.isInitialized).toBe(false)
        expect(calls).toEqual(['a', 'b', '-b', '-a'])
    } finally {
        vi.restoreAllMocks()
    }
})

it('目录和 ZIP 使用相同文件接口, 只列出直接子文件', () => {
    const folder = new FolderFileProvider(fileURLToPath(new URL('../example-mods/amber/', import.meta.url)))
    const zip = new ZipFileProvider('amber.zip', createTestArchive())
    expect(readContent(folder)).toEqual(readContent(zip))
    for (const source of [folder, zip]) {
        expect(source.getFiles('tables')).toEqual(['ItemTemplate.json', 'SkillTemplate.json'])
        expect(source.getFiles('none')).toEqual([])
        expect(() => source.openRead('../mod.json')).toThrow('无效')
    }
})

it('原版 GM 命令共用存档事务, 跳层不发奖励, 重开后保留独立计数', () => {
    let data: unknown = null
    const host = {
        now: () => 1,
        load: () => data,
        save: (value: unknown) => {
            data = structuredClone(value)
        }
    }
    const saves = SaveManager.inst().open(host)
    const lifecycle = GameBootstrap.inst()
    lifecycle.initialize()
    saves.create({name: 'Cli', seed: 42})
    PlayerManager.inst().selectStarterUnit({templateId: 1001})
    expect(GmManager.inst().getCommands()).toHaveLength(22)
    const items = PlayerManager.inst().getGameOverview()!.items
    for (const line of [
        'lvl 1 5',
        'stg 1 2',
        'con 1 3',
        'dup 1 4',
        'sta add -1',
        'twr set 2',
        'dgn clr 10001 2.5',
        'drw set 10001 1 3 4',
        'sed 123',
        'inf 1'
    ]) {
        expect(GmManager.inst().execute({commandLine: line}, getVanillaTables()).success, line).toBe(true)
    }
    expect(PlayerManager.inst().getGameOverview()!.items).toEqual(items)
    const before = structuredClone(data)
    expect(GmManager.inst().execute({commandLine: 'sta set -1'}).success).toBe(false)
    expect(data).toEqual(before)
    lifecycle.shutdown()
    expect(GmManager.inst().getCommands()).toEqual([])
    SaveManager.inst().open(host)
    expect(PlayerManager.inst().getGameOverview()).toMatchObject({stamina: 119, seed: 123})
    expect(DungeonManager.inst().getProgress({type: 1})).toMatchObject({
        data: {ClearedIds: [10001], BestDurationMap: {10001: 2.5}}
    })
})

it('单例按具体类区分, 先访问父类也不会覆盖子类', () => {
    const stamina = StaminaManager.inst()
    const daily = DailyManager.inst()
    expect(daily).toBeInstanceOf(DailyManager)
    expect(daily).not.toBe(stamina)
    expect(StaminaManager.inst()).toBe(stamina)
    expect(DailyManager.inst()).toBe(daily)
})

it('同一配置重复启动保留注册, 切换配置清理旧指令和旧表', async () => {
    const game = GameBootstrap.inst()
    const templates = TemplateManager.inst()
    const item = getVanillaTables().ItemTemplate[0]!
    const replacement = {...item, Name: '测试物品'}
    try {
        game.start()
        expect(templates.get(ItemTemplate, item.Id)).toBe(item)
        GmManager.inst().register('test.only', () => ({success: true, data: 'ok'}))
        game.start()
        expect(GmManager.inst().execute({commandLine: 'test.only'}).success).toBe(true)
        const pack = parseContent(
            new Map([
                ['mod.json', JSON.stringify({id: 'shop'})],
                ['tables/ItemTemplate.json', JSON.stringify([replacement])]
            ])
        )
        const content = await prepareModsAsync([pack], {})
        game.start(content)
        expect(templates.get(ItemTemplate, item.Id)).toMatchObject({...replacement, Key: 'shop:coin'})
        expect(templates.getByKey(ItemTemplate, 'shop:coin')).toBe(templates.get(ItemTemplate, item.Id))
        expect(GmManager.inst().execute({commandLine: 'test.only'}).success).toBe(false)
        game.start()
        expect(templates.getByKey(ItemTemplate, 'shop:coin')).toBeUndefined()
        expect(templates.getByKey(ItemTemplate, 'game:coin')).toBe(item)
    } finally {
        game.shutdown()
    }
    expect(templates.get(ItemTemplate, item.Id)).toBe(item)
})

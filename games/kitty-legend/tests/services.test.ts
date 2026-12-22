import '../web/mod/ModDiscovery.ts'
import {expect, it} from 'vitest'
import {GameLifecycleManager} from '../core/GameLifecycleManager.ts'
import {ServiceBase} from '../core/service/ServiceBase.ts'
import {GameSession} from '../core/GameSession.ts'
import {dungeonTables} from '../core/template/BattleTables.ts'
import {FolderFileProvider} from '../cli/FolderFileProvider.ts'
import {ZipFileProvider} from '../core/io/ZipFileProvider.ts'
import {readContent} from '../core/mod/ContentMod.ts'
import {createTestArchive} from './modFixture.ts'
import {fileURLToPath} from 'node:url'

it('初始化失败后逆序回滚, 关闭异常不跳过先前的服务', () => {
    const calls: string[] = []
    class TestService extends ServiceBase {
        constructor(private readonly name: string) {
            super()
        }

        override initialize() {
            calls.push(this.name)
            if (this.name === 'b') throw Error('启动失败')
        }

        override shutdown() {
            calls.push('-' + this.name)
            if (this.name === 'b') throw Error('关闭失败')
        }
    }
    const lifecycle = new GameLifecycleManager(['a', 'b', 'c'].map(name => new TestService(name)))
    expect(() => lifecycle.initialize()).toThrow(AggregateError)
    lifecycle.shutdown()
    expect(lifecycle.isInitialized).toBe(false)
    expect(calls).toEqual(['a', 'b', '-b', '-a'])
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
    const session = new GameSession(host)
    const lifecycle = GameLifecycleManager.create(session)
    lifecycle.initialize()
    session.saves.create({name: 'Cli', seed: 42})
    session.selectStarterUnit({templateId: 1001})
    expect(session.gm.getCommands()).toHaveLength(22)
    const items = session.getOverview()!.items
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
        expect(session.gm.execute({commandLine: line}, dungeonTables).success, line).toBe(true)
    }
    expect(session.getOverview()!.items).toEqual(items)
    const before = structuredClone(data)
    expect(session.gm.execute({commandLine: 'sta set -1'}).success).toBe(false)
    expect(data).toEqual(before)
    lifecycle.shutdown()
    expect(session.gm.getCommands()).toEqual([])
    const restored = new GameSession(host)
    expect(restored.getOverview()).toMatchObject({stamina: 119, seed: 123})
    expect(restored.adventures.getProgress({type: 1})).toMatchObject({
        data: {ClearedIds: [10001], BestDurationMap: {10001: 2.5}}
    })
})

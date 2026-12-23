import {DataManager} from '../gameplay/data/DataManager.ts'
import {InventoryManager} from '../gameplay/inventory/InventoryManager.ts'
import {PlayerManager} from '../gameplay/player/PlayerManager.ts'
import {GameEventBus} from '../gameplay/event/GameEventBus.ts'
import {ErrorCode} from '../gameplay/defines/ErrorCode.ts'
import {ModBase} from '../framework/mod/ModBase.ts'
import {registerModEntry, ModManager} from '../gameplay/mod/ModManager.ts'
import {parseContent} from '../gameplay/mod/ModLoader.ts'
import {expect, it} from 'vitest'
import {TrySelectStarterEvent, OnStarterSelectedEvent} from '../gameplay/event/Events.ts'
import {EventManager} from '../framework/event/EventManager.ts'
import {TickManager} from '../framework/tick/TickManager.ts'
import {SaveManager} from '../gameplay/save/SaveManager.ts'
import vanilla from '../mods/vanilla/mod.json'

it('优先级降序, 同级先进先出, 分发期间注销不影响本次快照', () => {
    const events = new EventManager<TrySelectStarterEvent>()
    const log: string[] = []
    const remove = events.register(TrySelectStarterEvent, () => log.push('last'))
    events.register(
        TrySelectStarterEvent,
        event => {
            log.push('first')
            remove()
            event.cancel()
        },
        2
    )
    events.register(TrySelectStarterEvent, () => log.push('second'), 2)
    expect(events.try(new TrySelectStarterEvent(1001))).toBe(false)
    events.try(new TrySelectStarterEvent(1001))
    expect(log).toEqual(['first', 'second', 'last', 'first', 'second'])
})

it('深度限制与异常退出后能继续分发', () => {
    class OnTestEvent {

        constructor(readonly value: number) {}
    }
    const events = new EventManager<OnTestEvent>()
    let max = 0
    const remove = events.register(OnTestEvent, ({value}) => {
        max = value
        events.on(new OnTestEvent(value + 1))
    })
    events.on(new OnTestEvent(1))
    expect(max).toBe(16)
    remove()
    const fail = events.register(OnTestEvent, () => {
        throw Error('test')
    })
    expect(() => events.on(new OnTestEvent(0))).toThrow('test')
    fail()
    events.register(OnTestEvent, ({value: n}) => {
        max = n
    })
    events.on(new OnTestEvent(20))
    expect(max).toBe(20)
})

it('30 Hz 固定帧按对象去重, 保留帧内快照, 关闭后清空累积', () => {
    const ticks = TickManager.inst()
    const log: number[] = []
    const b = {tick: () => log.push(2)}
    const a = {
        tick: () => {
            log.push(1)
            ticks.unregister(b)
        }
    }
    ticks.register(a)
    ticks.register(a)
    ticks.register(b)
    ticks.update(1 / 60)
    expect(log).toEqual([])
    ticks.update(1 / 60)
    ticks.update(1 / 30)
    expect(log).toEqual([1, 2, 1])
    ticks.shutdown()
    ticks.initialize()
    ticks.update(1 / 30)
    expect(log).toHaveLength(3)
    expect(() => ticks.update(Infinity)).toThrow()
})

function storage() {
    let value: unknown = null
    return {
        now: () => 1234,
        save: (next: unknown) => {
            value = structuredClone(next)
        },
        load: () => structuredClone(value)
    }
}

it('多存档开局, 奖励和 12 支阵容只落盘一次, 重启读档一致', () => {
    const host = storage()
    const game = SaveManager.inst().open(host)
    expect(game.create({name: 'Cli', seed: 42}).success).toBe(true)
    expect(game.create({name: 'Cli', seed: 0}).success).toBe(false)
    expect(PlayerManager.inst().selectStarterUnit({templateId: 9999}).success).toBe(false)
    expect(PlayerManager.inst().selectStarterUnit({templateId: 1001}).success).toBe(true)
    const snapshot = host.load()
    expect(PlayerManager.inst().selectStarterUnit({templateId: 1002}).success).toBe(false)
    expect(host.load()).toEqual(snapshot)
    const slot = SaveManager.inst().readSlots(snapshot)[0]!
    expect(slot.ItemMap).toEqual({10002: 10, 10003: 100})
    expect(slot.NextInstanceId).toBe(2)
    expect(Object.keys(slot.FormationMap)).toHaveLength(12)
    for (const row of Object.values(slot.FormationMap)) expect(row.Teams[0]?.UnitIdMap).toEqual({0: 1})
    expect(PlayerManager.inst().getGameOverview()?.products).toHaveLength(6)
    game.create({name: 'B', seed: 42})
    expect(PlayerManager.inst().getGameOverview()?.selected).toBe(false)
    const products = PlayerManager.inst().getGameOverview()?.products
    const restored = SaveManager.inst().open(host)
    expect(PlayerManager.inst().getGameOverview()?.products).toEqual(products)
    expect(PlayerManager.inst().getGameOverview()?.selected).toBe(true)
    expect(restored.load({name: 'B'}).success).toBe(true)
    expect(PlayerManager.inst().getGameOverview()?.items).toEqual([])
})

it('业务直接修改当前对象, 余额不足不会扣款或写盘', () => {
    const host = storage()
    const saves = SaveManager.inst().open(host)
    saves.create({name: 'Cli', seed: 42})
    const current = DataManager.inst().save
    const inventory = InventoryManager.inst()
    let writes = 0
    const save = host.save
    host.save = value => {
        writes++
        save(value)
    }
    const itemId = 10001
    const count = inventory.getCount(itemId)
    const result = saves.mutate(() => {
        expect(DataManager.inst().save).toBe(current)
        const response = inventory.consume({itemId, count: count + 1})
        expect(inventory.getCount(itemId)).toBe(count)
        return response
    })
    expect(result).toMatchObject({errorCode: ErrorCode.ResourceNotEnough})
    expect(writes).toBe(0)
    expect(saves.mutate(() => inventory.add({itemId, count: 1})).success).toBe(true)
    expect(DataManager.inst().save).toBe(current)
    expect(current.ItemMap[itemId]).toBe(count + 1)
    expect(writes).toBe(1)
})

it('监听取消或写盘失败不提交, 不通知, 可重新尝试', () => {
    const host = storage()
    const saves = SaveManager.inst().open(host)
    saves.create({name: 'Cli', seed: 1})
    const before = host.load()
    const select = () => PlayerManager.inst().selectStarterUnit({templateId: 1001})
    let count = 0
    GameEventBus.inst().register(OnStarterSelectedEvent, () => count++)
    const off = GameEventBus.inst().register(TrySelectStarterEvent, event => event.cancel())
    expect(select()).toMatchObject({errorCode: ErrorCode.Cancelled})
    off()
    const save = host.save
    host.save = () => {
        throw Error('写入失败')
    }
    expect(select).toThrow('写入失败')
    expect(host.load()).toEqual(before)
    expect(count).toBe(0)
    expect(PlayerManager.inst().getGameOverview()?.selected).toBe(false)
    host.save = save
    expect(select().success).toBe(true)
    expect(count).toBe(1)
})

it('拒绝旧版本和损坏档, 不写入任何数据', () => {
    const slot = SaveManager.inst().createNew('Cli', -1, 0)
    for (const invalid of [
        {...slot, Version: 3},
        {...slot, ItemMap: null},
        {...slot, NextInstanceId: -1}
    ]) {
        const host = storage()
        host.save({slots: [invalid]})
        expect(() => SaveManager.inst().open(host)).toThrow()
        expect(host.load()).toEqual({slots: [invalid]})
    }
})

it('Mod 依赖优先, 初始化幂等, 逆序回滚和卸载', ({onTestFinished}) => {
    const log: string[] = []
    let shouldFail = false
    class TestMod extends ModBase {
        override initialize() {
            if (shouldFail && this.id === 'a') throw Error('入口异常')
            log.push(this.id)
        }

        override shutdown() {
            log.push('-' + this.id)
        }
    }
    for (const id of ['a', 'b']) onTestFinished(registerModEntry(id, 'TestMod', TestMod))
    function mod(id: string, dependencies: string[] = []) {
        return {...vanilla, id, dependencies, entry: 'TestMod'}
    }
    const a = mod('a', ['b'])
    const b = mod('b')
    const mods = ModManager.inst().configure([a, b], ['a'])
    mods.initialize()
    mods.initialize()
    expect(mods.getAll().Mods.map(m => m.Id)).toEqual(['vanilla', 'b', 'a'])
    mods.shutdown()
    mods.shutdown()
    expect(log).toEqual(['b', 'a', '-a', '-b'])
    expect(() => ModManager.inst().configure([a]).initialize()).toThrow('缺少')
    expect(() =>
        ModManager.inst()
            .configure([a, mod('b', ['a'])])
            .initialize()
    ).toThrow('循环')
    expect(() =>
        ModManager.inst()
            .configure([b, mod('B')])
            .initialize()
    ).toThrow('重复')
    mods.configure([a, b], ['a'])
    shouldFail = true
    expect(() => mods.initialize()).toThrow('入口异常')
    expect(log.slice(-3)).toEqual(['b', '-a', '-b'])
    expect(mods.getAll().Mods.every(mod => !mod.IsLoaded)).toBe(true)
})

it('逻辑 Mod 按 ID 和类型定位同一实例, 取消选择不落盘, 卸载恢复开局', ({onTestFinished}) => {
    class TestMod extends ModBase {
        private off?: () => void

        override initialize() {
            this.off = GameEventBus.inst().register(TrySelectStarterEvent, event => event.cancel())
        }

        override shutdown() {
            this.off?.()
        }
    }
    const guard = {id: 'test', entry: 'TestMod'}
    onTestFinished(registerModEntry(guard.id, guard.entry, TestMod))
    const host = storage()
    const game = SaveManager.inst().open(host)
    game.create({name: 'Cli', seed: 42})
    const before = host.load()
    const {manifest} = parseContent(new Map([['mod.json', JSON.stringify(guard)]]))
    const mods = ModManager.inst().configure([manifest])
    mods.initialize()
    expect(mods.getMod(TestMod)).toBeInstanceOf(TestMod)
    expect(mods.getMod(guard.id)).toBe(mods.getMod(TestMod))
    expect(PlayerManager.inst().selectStarterUnit({templateId: 1001})).toMatchObject({errorCode: ErrorCode.Cancelled})
    expect(host.load()).toEqual(before)
    mods.shutdown()
    expect(mods.getMod(guard.id)).toBeUndefined()
    expect(PlayerManager.inst().selectStarterUnit({templateId: 1001}).success).toBe(true)
})

it('同名且字段相同的事件按构造函数区分, 取消订阅只影响指定事件', () => {
    const First = class OnTestEvent {}
    const Second = class OnTestEvent {}
    const events = new EventManager<InstanceType<typeof First | typeof Second>>()
    let count = 0
    const handler = () => count++
    events.register(First, handler)
    events.register(Second, handler)
    events.on(new First())
    expect(count).toBe(1)
    events.unregister(First, handler)
    events.on(new First())
    events.on(new Second())
    expect(count).toBe(2)
})

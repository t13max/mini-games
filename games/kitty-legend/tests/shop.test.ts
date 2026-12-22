import {getGameOverview} from '../core/gameplay/player/GameOverviewQuery.ts'
import {ShopManager} from '../core/gameplay/shop/ShopManager.ts'
import {SaveManager} from '../core/gameplay/save/SaveManager.ts'
import {RewardManager} from '../core/gameplay/reward/RewardManager.ts'
import {PlayerManager} from '../core/gameplay/player/PlayerManager.ts'
import {DailyManager} from '../core/gameplay/daily/DailyManager.ts'
import {TemplateManager} from '../core/template/TemplateManager.ts'
import {GameEventBus} from '../core/event/GameEventBus.ts'
import {OnRewardReceivedEvent} from '../core/event/Events.ts'
import {expect, it} from 'vitest'
import type {SaveData} from '../core/data/Datas.ts'
import {vanillaTables, type GameTables} from '../core/template/GameTables.ts'
import {shopCommand} from '../cli/ShopCommand.ts'
import {equipmentCommand} from '../cli/EquipmentCommand.ts'
import original from './fixtures/csharp-shop.json'

function start(tables: GameTables = vanillaTables) {
    let slots: {slots: SaveData[]} | null = null
    const host = {
        now: () => 1,
        load: () => slots,
        save: (data: unknown) => {
            slots = structuredClone(data as typeof slots)
        }
    }
    TemplateManager.inst().setTables(tables)
    const load = () => SaveManager.inst().open(host)
    const game = load()
    game.create({name: 'Cli', seed: 42})
    expect(PlayerManager.inst().selectStarterUnit({templateId: 1001}).success).toBe(true)
    const reject = (message: string): never => {
        throw Error(message)
    }
    const run = (command: string) => {
        load()
        const result = shopCommand(command, reject) ?? equipmentCommand(command, reject)
        expect(result, command).toBeTruthy()
        return result
    }
    return {load, run, slot: () => slots!.slots[0]!}
}

// 原版 Cli.dll shell 以种子 42 选骑士后执行. 第二组在第一组命令基础上继续跨日.
const firstDay = [
    'daily sign',
    'inventory add 10001 100000',
    'inventory add 10015 10000',
    'shop buy 1',
    'shop buy 2',
    'shop buy 3',
    'shop buy 4',
    'shop buy 5',
    'shop buy 6',
    'shop refresh',
    'shop refresh',
    'shop refresh',
    'reward preview 10101',
    'reward receive 10101'
]
const nextDay = ['inventory use 10006 1', 'daily next', 'daily sign', 'reward receive 40024', 'shop buy 1']

it('商店折扣, 签到, 随机奖励和换日与原版两份存档一致', () => {
    const {run, slot} = start()
    for (const [i, commands] of [firstDay, nextDay].entries()) {
        commands.forEach(run)
        // C# JSON 用最短十进制表示 float. 读回单精度后逐值精确比较.
        const snapshot = structuredClone(original[i]!)
        for (const equip of Object.values(snapshot.EquipMap)) {
            const attrs: Record<string, number> = equip.Attrs
            for (const [key, value] of Object.entries(attrs)) attrs[key] = Math.fround(value)
        }
        for (const [key, expected] of Object.entries(snapshot)) {
            expect(slot()[key as keyof SaveData], key).toEqual(expected)
        }
    }
})

it('同商品限购跨刷新累计, 换日重置次数和体力, 失败不改动存档', () => {
    const {run, slot} = start()
    function reject(command: string, message: string) {
        const before = structuredClone(slot())
        expect(() => run(command)).toThrow(message)
        expect(slot()).toEqual(before)
    }
    reject('shp buy 1', '货币不足')
    reject('shp ref', '金币不足')
    reject('shop buy 9', '商品不存在')
    run('day sig')
    reject('daily sign', '已经领取')
    run('inv add 10001 50000')
    for (let i = 0; i < 3; i++) run('shp buy 1')
    reject('shop buy 1', '售罄')
    run('shp ref')
    reject('shop buy 1', '每日购买上限')
    run('shp ref')
    run('shp ref')
    reject('shp ref', '次数已经用完')
    run('inv use 10006 1')
    expect(slot().Daily.Stamina).toBe(180)
    run('day nxt')
    expect(slot().Daily).toEqual({Day: 2, Stamina: 120, SignedDays: [1]})
    expect(slot().Shop.DailyBuyCountMap).toEqual({})
    expect(slot().Shop.DailyRefreshCount).toBe(0)
    run('shp buy 1')
})

it('随机预览只推进抽取序列, 自定义混合奖励按顺序创建实例, 超量发放回滚', () => {
    const tables = structuredClone(vanillaTables) as GameTables
    const reward = {
        Id: 99999,
        Key: '',
        Desc: '',
        Guaranteed: ['3*1002*1', '5*10001*1', '4*10001*1'],
        Random: [],
        Weights: []
    }
    tables.RewardTemplate.push(reward)
    const {run, slot} = start(tables)
    const before = structuredClone(slot())
    run('rwd pre 10101')
    expect(slot()).toEqual({...before, RandomCount: before.RandomCount + 1})
    run('rwd get 99999')
    expect(slot().UnitMap[2]?.TemplateId).toBe(1002)
    expect(slot().EquipMap[3]?.TemplateId).toBe(10001)
    expect(slot().AccessoryMap[4]?.TemplateId).toBe(10001)
    const received = structuredClone(slot())
    reward.Guaranteed.push('1*10002*2147483647')
    expect(() => run('rwd get 99999')).toThrow('超出范围')
    expect(slot()).toEqual(received)
})

it('奖励事件仅在领取写入成功后触发, 预览和失败不通知', () => {
    let blocked = false
    const game = SaveManager.inst().open({
        load: () => null,
        now: () => 1,
        save: () => {
            if (blocked) throw Error('写入失败')
        }
    })
    const received: number[] = []
    GameEventBus.inst().register(OnRewardReceivedEvent, reward => {
        expect(Object.isFrozen(reward.entries[0])).toBe(true)
        received.push(reward.rewardId)
    })
    game.create({name: 'Cli', seed: 42})
    PlayerManager.inst().selectStarterUnit({templateId: 1001})
    game.mutate(() => RewardManager.inst().resolveReward({rewardId: 10101, receive: false}))
    game.mutate(() => DailyManager.inst().signIn())
    game.mutate(() => DailyManager.inst().signIn())
    const before = getGameOverview()
    blocked = true
    expect(() => game.mutate(() => ShopManager.inst().buy({index: 1}))).toThrow('写入失败')
    expect(getGameOverview()).toEqual(before)
    expect(received).toEqual([70001, 30001])
    blocked = false
    const purchase = game.mutate(() => ShopManager.inst().buy({index: 1}))
    expect(purchase).toHaveProperty('response')
    expect(purchase).not.toHaveProperty('draw')
    expect(received).toEqual([70001, 30001, 40001])
})

import {getGameOverview} from '../core/gameplay/player/GameOverviewQuery.ts'
import {SaveManager} from '../core/gameplay/save/SaveManager.ts'
import {PlayerManager} from '../core/gameplay/player/PlayerManager.ts'
import {TemplateManager} from '../core/template/TemplateManager.ts'
import {expect, it} from 'vitest'
import type {SaveData} from '../core/data/Datas.ts'
import {vanillaTables, type GameTables} from '../core/template/GameTables.ts'
import {shopCommand} from '../cli/ShopCommand.ts'
import original from './fixtures/csharp-purchases.json'

function start(tables: GameTables = vanillaTables) {
    let data: {slots: SaveData[]} | null = null
    const host = {
        now: () => original.PlayerProgress.RechargeOrders[0]!.CreateAt,
        load: () => data,
        save: (value: unknown) => {
            data = structuredClone(value as typeof data)
        }
    }
    TemplateManager.inst().setTables(tables)
    const load = () => SaveManager.inst().open(host)
    const reject = (message: string): never => {
        throw Error(message)
    }
    const run = (command: string) => {
        load()
        return shopCommand(command, reject, tables)
    }
    expect(run('cat gft')).toContain('新手礼包')
    expect(run('catalog recharge')).toContain('8880')
    const game = load()
    game.create({name: 'Cli', seed: 42})
    PlayerManager.inst().selectStarterUnit({templateId: 1001})
    return {run, load, slot: () => data!.slots[0]!}
}

it('六档模拟充值和三种礼包交错购买, 重复购买和换日后与原版 CLI 存档一致', () => {
    const {run, load, slot} = start()
    const commands = [
        'recharge buy 10001',
        'rcg buy 10002',
        'gift buy 10001',
        'recharge buy 10003',
        'gft buy 10002',
        'rcg buy 10004',
        'gift buy 10003',
        'recharge buy 10005',
        'recharge buy 10006',
        'gift buy 10001',
        'daily next'
    ]
    for (const command of commands) expect(run(command)).toBeTruthy()
    expect(slot()).toMatchObject(original)
    load()
    expect(getGameOverview()?.orders.map(row => row.orderId)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
    expect(run('orders')).toContain('#10  礼包 10001')
    expect(run('ply sh')).toContain('#1')
})

it('余额不足, 无效价格和发奖失败均不会扣钻石或占用订单号', () => {
    const tables = structuredClone(vanillaTables) as GameTables
    const {run, slot} = start(tables)
    expect(() => run('gift buy 10001')).toThrow('钻石不足')
    expect(() => run('rcg buy 9999')).toThrow('配置不存在')
    tables.RechargeTemplate[0] = {...tables.RechargeTemplate[0]!, Price: 0}
    expect(() => run('rcg buy 10001')).toThrow('价格配置无效')
    run('rcg buy 10002')
    const before = structuredClone(slot())
    const reward = tables.RewardTemplate.find(row => row.Id === tables.GiftPackTemplate[0]!.RewardId)!
    reward.Guaranteed.push('1*10002*2147483647')
    expect(() => run('gft buy 10001')).toThrow('超出范围')
    expect(slot()).toEqual(before)
    expect(slot().PlayerProgress.NextOrderId).toBe(2)
})

it('拒绝跨类别重复订单号和损坏的下一订单号', () => {
    const {run, load, slot} = start()
    run('rcg buy 10002')
    run('gft buy 10001')
    const progress = slot().PlayerProgress
    progress.GiftPackOrders[0]!.OrderId = 1
    expect(load).toThrow('存档订单无效')
    progress.GiftPackOrders[0]!.OrderId = 2
    progress.NextOrderId = 1
    expect(load).toThrow('存档订单无效')
})

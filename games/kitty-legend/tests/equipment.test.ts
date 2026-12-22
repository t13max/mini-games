import {ErrorCode} from '../core/defines/ErrorCode.ts'
import {InventoryAction, EquipmentAction} from '../core/defines/GameplayActions.ts'
import rolls from './fixtures/csharp-rolls.json'
import {expect, it} from 'vitest'
import {GameSession} from '../core/GameSession.ts'
import type {SaveData} from '../core/data/Datas.ts'
import {prepareTraining} from '../core/combat/CombatScenario.ts'
import {runCombat} from '../core/combat/CombatFactory.ts'
import {combatCommand} from '../cli/CombatCommand.ts'

function start(seed = 42) {
    let saved: {slots: SaveData[]} | null = null
    let failed = false
    const host = {
        now: () => 1,
        load: () => saved,
        save: (value: unknown) => {
            if (failed) throw Error('写入失败')
            saved = structuredClone(value as {slots: SaveData[]})
        }
    }
    const manager = new GameSession(host)
    manager.saves.create({name: 'Cli', seed})
    manager.selectStarterUnit({templateId: 1001})
    return {
        manager,
        reload: () => new GameSession(host),
        slot: () => saved!.slots[0]!,
        fail: () => {
            failed = true
        }
    }
}

it('种子 42 的开局, 连续掉落和四级强化与原版 CLI 存档一致', () => {
    const {manager, reload, slot} = start()
    manager.inventory.changeInventory({action: EquipmentAction.Create, id: 10001, count: 2})
    manager.inventory.changeInventory({action: EquipmentAction.Preset, id: 10001, count: 1})
    const game = reload()
    game.inventory.changeInventory({action: InventoryAction.AddItem, id: 10001, count: 63000})
    const before = structuredClone(slot())
    expect(game.inventory.changeInventory({action: EquipmentAction.Enhance, id: 2})).toMatchObject({
        errorCode: ErrorCode.ResourceNotEnough
    })
    expect(slot()).toEqual(before)
    game.inventory.changeInventory({action: InventoryAction.AddItem, id: 10004, count: 30})
    for (let i = 1; i <= 4; i++)
        expect(reload().inventory.changeInventory({action: EquipmentAction.Enhance, id: 2}).success).toBe(true)
    // 原版 Cli.dll shell 中按相同顺序执行, 存档使用单精度数值.
    expect(slot().EquipMap[2]).toEqual({
        Id: 2,
        TemplateId: 10001,
        Level: 4,
        MainAttrKey: 40,
        Attrs: {40: Math.fround(8.23), 110: Math.fround(4.34), 100: Math.fround(11.02)},
        EnhancedSubAttrKeys: [100, 110]
    })
    expect(slot().EquipMap[3]?.Attrs).toEqual({50: Math.fround(9.91), 40: Math.fround(8.74), 110: Math.fround(5.04)})
    expect(slot().EquipMap[4]?.Attrs).toEqual({40: 10, 50: 10, 100: 10})
    expect(slot().RandomCount).toBe(32)
    expect(slot().ItemMap).toEqual({10002: 10, 10003: 100})
    expect(reload().inventory.changeInventory({action: EquipmentAction.Enhance, id: 2})).toMatchObject({
        errorCode: ErrorCode.InvalidState
    })
})

it('同槽替换, 饰品排重, 穿戴中不可删除, 卸下后可以删除', () => {
    const {manager, reload, slot} = start()
    const change = manager.inventory.changeInventory.bind(manager)
    change({action: EquipmentAction.Preset, id: 10001, count: 2})
    change({action: EquipmentAction.Equip, unitId: 1, id: 2})
    expect(change({action: EquipmentAction.Remove, id: 2}).success).toBe(false)
    change({action: EquipmentAction.Equip, unitId: 1, id: 3})
    expect(change({action: EquipmentAction.Remove, id: 2}).success).toBe(true)
    change({action: EquipmentAction.CreateAccessory, id: 10001, count: 2})
    change({action: EquipmentAction.CreateAccessory, id: 10002, count: 1})
    change({action: EquipmentAction.CreateAccessory, id: 10003, count: 1})
    change({action: EquipmentAction.WearAccessory, unitId: 1, id: 4})
    expect(change({action: EquipmentAction.WearAccessory, unitId: 1, id: 5}).success).toBe(false)
    change({action: EquipmentAction.WearAccessory, unitId: 1, id: 6})
    expect(change({action: EquipmentAction.WearAccessory, unitId: 1, id: 7}).success).toBe(false)
    expect(change({action: EquipmentAction.RemoveAccessory, id: 4}).success).toBe(false)
    expect(reload().roster.getLoadout({unitId: 1})?.hero).toMatchObject({
        EquipPresetIds: [-3],
        AccessoryTemplateIds: [10001, 10002]
    })
    change({action: EquipmentAction.TakeOffAccessory, unitId: 1, id: 4})
    expect(change({action: EquipmentAction.RemoveAccessory, id: 4}).success).toBe(true)
    expect(change({action: EquipmentAction.Unequip, unitId: 1, id: 1}).success).toBe(true)
    expect(slot().UnitMap[1]?.EquipIdMap).toEqual({})
})

it('穿戴后的网页试战与 CLI 使用相同强化值, 战报和随机种子, 不改存档', () => {
    const {manager, slot} = start()
    const change = manager.inventory.changeInventory.bind(manager)
    change({action: EquipmentAction.Preset, id: 10001, count: 1})
    change({action: EquipmentAction.CreateAccessory, id: 10001, count: 1})
    change({action: EquipmentAction.Equip, unitId: 1, id: 2})
    change({action: EquipmentAction.WearAccessory, unitId: 1, id: 3})
    change({action: InventoryAction.AddItem, id: 10001, count: 8000})
    change({action: InventoryAction.AddItem, id: 10004, count: 6})
    change({action: EquipmentAction.Enhance, id: 2})
    change({action: EquipmentAction.Enhance, id: 2})
    const before = structuredClone(slot())
    const training = prepareTraining(manager.roster.getLoadout({unitId: 1})!)
    const report = runCombat(training.request, training.tables)
    expect(report).toEqual(JSON.parse(combatCommand(['combat', 'saved', '1', '--json'], undefined, manager)))
    expect(manager.getOverview()!.equipment[0]!.attrs[0]).toBe('攻击 +13')
    expect(slot()).toEqual(before)
})

it('写入失败不消耗随机数和实例编号, 损坏的槽位关系拒绝读入', () => {
    const {manager, reload, slot, fail} = start()
    const before = structuredClone(slot())
    fail()
    expect(() => manager.inventory.changeInventory({action: EquipmentAction.Create, id: 10001, count: 2})).toThrow(
        '写入失败'
    )
    expect(manager.getOverview()!.equipment).toEqual([])
    expect(slot()).toEqual(before)
    slot().UnitMap[1]!.EquipIdMap[1] = 99
    expect(reload).toThrow('槽位')
})

it('主动使用体力药剂可超过每日初始体力, 普通消耗不增加体力', () => {
    const {manager, reload, slot} = start()
    const change = manager.inventory.changeInventory.bind(manager)
    expect(change({action: InventoryAction.UseItem, id: 10003, count: 1})).toMatchObject({
        errorCode: ErrorCode.InvalidState
    })
    change({action: InventoryAction.AddItem, id: 10006, count: 3})
    const before = structuredClone(slot())
    expect(change({action: InventoryAction.UseItem, id: 10006, count: 4})).toMatchObject({
        errorCode: ErrorCode.ResourceNotEnough
    })
    expect(change({action: InventoryAction.ConsumeItem, id: 10006, count: -1})).toMatchObject({
        errorCode: ErrorCode.InvalidArgument
    })
    expect(slot()).toEqual(before)
    expect(change({action: InventoryAction.UseItem, id: 10006, count: 2}).success).toBe(true)
    expect(reload().getOverview()?.stamina).toBe(240)
    expect(change({action: InventoryAction.ConsumeItem, id: 10006, count: 1}).success).toBe(true)
    expect(slot().ItemMap[10006]).toBeUndefined()
    expect(slot().RandomCount).toBe(12)
    expect(reload().getOverview()?.stamina).toBe(240)
})

it('种子 1701 按模板编号各生成一件装备, 全部 84 组词条与原版一致', () => {
    const {manager, slot} = start(1701)
    expect(rolls).toHaveLength(84)
    for (const row of rolls) {
        const id = slot().NextInstanceId
        expect(
            manager.inventory.changeInventory({action: EquipmentAction.Create, id: row.TemplateId, count: 1}).success
        ).toBe(true)
        const equip = slot().EquipMap[id]!
        expect(equip.MainAttrKey).toBe(row.MainAttrKey)
        expect(equip.Attrs).toEqual(
            Object.fromEntries(Object.entries(row.Attrs).map(([key, value]) => [key, Math.fround(value)]))
        )
    }
    expect(slot().RandomCount).toBe(768)
})

import {SaveManager} from '../gameplay/save/SaveManager.ts'
import {PlayerManager} from '../gameplay/player/PlayerManager.ts'
import {InventoryManager} from '../gameplay/inventory/InventoryManager.ts'
import {EquipmentManager} from '../gameplay/equipment/EquipmentManager.ts'
import {UnitManager} from '../gameplay/unit/UnitManager.ts'
import {ErrorCode} from '../gameplay/defines/ErrorCode.ts'
import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {expect, it} from 'vitest'
import type {SaveData} from '../gameplay/data/Datas.ts'
import {AttrKey} from '../gameplay/combat/unit/attr/AttrKey.ts'
import {describeEquipment, prepareScenario, prepareTraining} from '../gameplay/combat/scenario/CombatScenario.ts'
import {runCombat} from '../gameplay/combat/scenario/CombatFactory.ts'
import {combatCommand} from '../tools/cli/command/CombatCommand.ts'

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
    const manager = SaveManager.inst().open(host)
    manager.create({name: 'Cli', seed})
    PlayerManager.inst().selectStarterUnit({templateId: 1001})
    return {
        manager,
        reload: () => SaveManager.inst().open(host),
        slot: () => saved!.slots[0]!,
        fail: () => {
            failed = true
        }
    }
}

it('种子 42 的开局, 连续掉落和四级强化与原版 CLI 存档一致', () => {
    const {manager, reload, slot} = start()
    manager.mutate(() => EquipmentManager.inst().create({templateId: 10001, count: 2}))
    manager.mutate(() => EquipmentManager.inst().createPreset({presetId: 10001, count: 1}))
    const game = reload()
    game.mutate(() =>
        InventoryManager.inst().describeChange(10001, () => InventoryManager.inst().add({itemId: 10001, count: 63000}))
    )
    const before = structuredClone(slot())
    expect(EquipmentManager.inst().previewEnhancement(2)).toContain('→')
    expect(slot()).toEqual(before)
    expect(game.mutate(() => EquipmentManager.inst().enhance({equipId: 2}))).toMatchObject({
        errorCode: ErrorCode.ResourceNotEnough
    })
    expect(slot()).toEqual(before)
    game.mutate(() =>
        InventoryManager.inst().describeChange(10004, () => InventoryManager.inst().add({itemId: 10004, count: 30}))
    )
    for (let i = 1; i <= 4; i++)
        expect(reload().mutate(() => EquipmentManager.inst().enhance({equipId: 2})).success).toBe(true)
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
    expect(EquipmentManager.inst().previewEnhancement(2)).toBeUndefined()
    expect(slot().ItemMap).toEqual({10002: 10, 10003: 100})
    expect(reload().mutate(() => EquipmentManager.inst().enhance({equipId: 2}))).toMatchObject({
        errorCode: ErrorCode.InvalidState
    })
})

it('同槽替换, 饰品排重, 穿戴中不可删除, 卸下后可以删除', () => {
    const {manager, reload, slot} = start()
    manager.mutate(() => EquipmentManager.inst().createPreset({presetId: 10001, count: 2}))
    manager.mutate(() => EquipmentManager.inst().equip({unitId: 1, equipId: 2}))
    expect(manager.mutate(() => EquipmentManager.inst().remove({equipId: 2})).success).toBe(false)
    manager.mutate(() => EquipmentManager.inst().equip({unitId: 1, equipId: 3}))
    expect(manager.mutate(() => EquipmentManager.inst().remove({equipId: 2})).success).toBe(true)
    manager.mutate(() => EquipmentManager.inst().createAccessory({templateId: 10001, count: 2}))
    manager.mutate(() => EquipmentManager.inst().createAccessory({templateId: 10002, count: 1}))
    manager.mutate(() => EquipmentManager.inst().createAccessory({templateId: 10003, count: 1}))
    manager.mutate(() => EquipmentManager.inst().wearAccessory({unitId: 1, accessoryId: 4}))
    expect(manager.mutate(() => EquipmentManager.inst().wearAccessory({unitId: 1, accessoryId: 5})).success).toBe(false)
    manager.mutate(() => EquipmentManager.inst().wearAccessory({unitId: 1, accessoryId: 6}))
    expect(manager.mutate(() => EquipmentManager.inst().wearAccessory({unitId: 1, accessoryId: 7})).success).toBe(false)
    expect(manager.mutate(() => EquipmentManager.inst().removeAccessory({accessoryId: 4})).success).toBe(false)
    reload()
    expect(UnitManager.inst().getLoadout({unitId: 1})?.hero).toMatchObject({
        EquipPresetIds: [-3],
        AccessoryTemplateIds: [10001, 10002]
    })
    manager.mutate(() => EquipmentManager.inst().takeOffAccessory({unitId: 1, accessoryId: 4}))
    expect(manager.mutate(() => EquipmentManager.inst().removeAccessory({accessoryId: 4})).success).toBe(true)
    expect(manager.mutate(() => EquipmentManager.inst().unequip({unitId: 1, slot: 1})).success).toBe(true)
    expect(slot().UnitMap[1]?.EquipIdMap).toEqual({})
})

it('穿戴后的网页试战与 CLI 使用相同强化值, 战报和随机种子, 不改存档', () => {
    const {manager, slot} = start()
    manager.mutate(() => EquipmentManager.inst().createPreset({presetId: 10001, count: 1}))
    manager.mutate(() => EquipmentManager.inst().createAccessory({templateId: 10001, count: 1}))
    manager.mutate(() => EquipmentManager.inst().equip({unitId: 1, equipId: 2}))
    manager.mutate(() => EquipmentManager.inst().wearAccessory({unitId: 1, accessoryId: 3}))
    manager.mutate(() =>
        InventoryManager.inst().describeChange(10001, () => InventoryManager.inst().add({itemId: 10001, count: 8000}))
    )
    manager.mutate(() =>
        InventoryManager.inst().describeChange(10004, () => InventoryManager.inst().add({itemId: 10004, count: 6}))
    )
    manager.mutate(() => EquipmentManager.inst().enhance({equipId: 2}))
    manager.mutate(() => EquipmentManager.inst().enhance({equipId: 2}))
    const before = structuredClone(slot())
    const training = prepareTraining(UnitManager.inst().getLoadout({unitId: 1})!)
    expect(training.request).toMatchObject({
        DungeonId: 10001,
        Seed: 12345,
        FormationType: 1,
        MaxDuration: 60,
        ModeType: 1
    })
    expect(training.request.Units[1]).toMatchObject({TemplateId: 9001, Level: 1, Quality: 2, FactionId: 2})
    const gear = describeEquipment(training.request, training.tables)
    expect(gear[0]).toMatchObject({
        unitId: training.request.Units[0]!.TemplateId,
        equipment: [{id: slot().EquipMap[2]!.TemplateId, level: slot().EquipMap[2]!.Level}],
        accessories: [10001]
    })
    expect(gear[1]).toMatchObject({unitId: 9001, equipment: [], accessories: []})
    const report = runCombat(training.request, training.tables)
    expect(report).toEqual(JSON.parse(combatCommand(['combat', 'saved', '1', '--json'])))
    const overview = PlayerManager.inst().getGameOverview()!
    expect(overview.equipment[0]!.attrs[0]).toBe('攻击 +13')
    const fighter = prepareScenario(training.request, training.tables).units[0]!
    expect(overview.units[0]!.attributes).toEqual({
        hp: fighter.maxHp,
        attack: fighter.attributes.get(AttrKey.Attack),
        magic: fighter.attributes.get(AttrKey.Magic),
        armor: fighter.attributes.get(AttrKey.Armor),
        resist: fighter.attributes.get(AttrKey.MagicResist),
        attackSpeed: fighter.attributes.get(AttrKey.AttackSpeed)
    })
    expect(slot()).toEqual(before)
})

it('写入失败不消耗随机数和实例编号, 损坏的槽位关系拒绝读入', () => {
    const {manager, reload, slot, fail} = start()
    const before = structuredClone(slot())
    fail()
    expect(() => manager.mutate(() => EquipmentManager.inst().create({templateId: 10001, count: 2}))).toThrow(
        '写入失败'
    )
    expect(PlayerManager.inst().getGameOverview()!.equipment).toEqual([])
    expect(slot()).toEqual(before)
    slot().UnitMap[1]!.EquipIdMap[1] = 99
    expect(reload).toThrow('槽位')
})

it('主动使用体力药剂可超过每日初始体力, 普通消耗不增加体力', () => {
    const {manager, reload, slot} = start()
    expect(
        manager.mutate(() =>
            InventoryManager.inst().describeChange(10003, () => InventoryManager.inst().use({itemId: 10003, count: 1}))
        )
    ).toMatchObject({
        errorCode: ErrorCode.InvalidState
    })
    manager.mutate(() =>
        InventoryManager.inst().describeChange(10006, () => InventoryManager.inst().add({itemId: 10006, count: 3}))
    )
    const before = structuredClone(slot())
    expect(
        manager.mutate(() =>
            InventoryManager.inst().describeChange(10006, () => InventoryManager.inst().use({itemId: 10006, count: 4}))
        )
    ).toMatchObject({
        errorCode: ErrorCode.ResourceNotEnough
    })
    expect(
        manager.mutate(() =>
            InventoryManager.inst().describeChange(10006, () =>
                InventoryManager.inst().consume({itemId: 10006, count: -1})
            )
        )
    ).toMatchObject({
        errorCode: ErrorCode.InvalidArgument
    })
    expect(slot()).toEqual(before)
    expect(
        manager.mutate(() =>
            InventoryManager.inst().describeChange(10006, () => InventoryManager.inst().use({itemId: 10006, count: 2}))
        ).success
    ).toBe(true)
    reload()
    expect(PlayerManager.inst().getGameOverview()?.stamina).toBe(240)
    expect(
        manager.mutate(() =>
            InventoryManager.inst().describeChange(10006, () =>
                InventoryManager.inst().consume({itemId: 10006, count: 1})
            )
        ).success
    ).toBe(true)
    expect(slot().ItemMap[10006]).toBeUndefined()
    expect(slot().RandomCount).toBe(12)
    reload()
    expect(PlayerManager.inst().getGameOverview()?.stamina).toBe(240)
})

it('种子 1701 按模板编号各生成一件装备, 每件装备均有有效主属性', () => {
    const {manager, slot} = start(1701)
    const rolls = getVanillaTables().EquipTemplate
    for (const row of rolls) {
        const id = slot().NextInstanceId
        expect(manager.mutate(() => EquipmentManager.inst().create({templateId: row.Id, count: 1})).success).toBe(true)
        const equip = slot().EquipMap[id]!
        expect(equip.TemplateId).toBe(row.Id)
        expect(equip.Attrs[equip.MainAttrKey]).toBeGreaterThan(0)
    }
    expect(slot().RandomCount).toBe(768)
})

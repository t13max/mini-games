import {PlayerManager} from '../gameplay/player/PlayerManager.ts'
import {InventoryManager} from '../gameplay/inventory/InventoryManager.ts'
import {expect, it} from 'vitest'
import {RandomUtils} from '../framework/random/RandomUtils.ts'
import {SaveManager} from '../gameplay/save/SaveManager.ts'
import {IntMapConverter} from '../framework/converter/IntMapConverter.ts'
import {Vector3IntConverter} from '../framework/converter/Vector3IntConverter.ts'

it('v4 单档往返, 失败写入和版本不匹配不覆盖当前存档', () => {
    let value: unknown = null
    let blocked = false
    const host = {
        load: () => value,
        now: () => 42,
        save: (next: unknown) => {
            if (blocked) throw Error('写入失败')
            value = structuredClone(next)
        }
    }
    const saves = SaveManager.inst().open(host)
    const original = saves.createNew('RoundTrip', 42, 42)
    original.Daily.Stamina = 96
    original.Tower.Level = 3
    expect(saves.importSave({json: '\uFEFF' + JSON.stringify(original)})).toEqual({
        success: true,
        data: original.Name
    })
    const snapshot = saves.getCurrent()!
    snapshot.Daily.Stamina = 0
    snapshot.Tower.Level = 0
    expect(saves.getCurrent()).toMatchObject({Daily: {Stamina: 96}, Tower: {Level: 3}})
    const result = saves.exportSave()
    if (!result.success) throw Error(result.message)
    expect(JSON.parse(result.data)).toEqual(original)
    const before = structuredClone(value)
    for (const data of [
        original,
        {...original, Name: 'future', Version: 5},
        {...original, Name: 'broken', ItemMap: null}
    ]) {
        const original = saves.createNew('RoundTrip', 42, 42)
        original.Daily.Stamina = 96
        original.Tower.Level = 3
        expect(saves.importSave({json: JSON.stringify(data)}).success).toBe(false)
    }
    blocked = true
    expect(() => saves.delete({name: original.Name})).toThrow('写入失败')
    expect(PlayerManager.inst().getGameOverview()).toMatchObject({name: original.Name, stamina: 96, towerLevel: 3})
    expect(value).toEqual(before)
    blocked = false
    expect(saves.writeCurrent().success).toBe(true)
    expect(saves.delete({name: original.Name}).success).toBe(true)
    expect(PlayerManager.inst().getGameOverview()).toBeUndefined()
    expect(SaveManager.inst().open(host).getAll()).toEqual([])
})

it('同一快照共享随机序列, 隔离副本和修改种子后各自恢复', () => {
    const save = SaveManager.inst().createNew('A', 42, 1)
    const copy = structuredClone(save)
    const source = RandomUtils.forSave(save)
    const baseline = new RandomUtils(save.Seed, save.RandomCount)
    for (let i = 0; i < 4097; i++) source.nextDouble()
    for (let i = 0; i < 4097; i++) baseline.nextDouble()
    expect(new RandomUtils(save.Seed, save.RandomCount).nextDouble()).toBe(baseline.nextDouble())
    expect(RandomUtils.forSave(save)).toBe(source)
    expect(copy.RandomCount).toBeLessThan(save.RandomCount)
    save.Seed = -42
    save.RandomCount = 0
    expect(RandomUtils.forSave(save).nextDouble()).toBe(new RandomUtils(-42).nextDouble())
})

it('原版转换器保留键顺序, 重复键报错, 非法坐标使用无效高度', () => {
    const map = new IntMapConverter()
    expect(map.writeJson(map.readJson('2, 1,3'))).toBe('2,1,3')
    expect(() => map.readJson('1,1')).toThrow()
    const vector = new Vector3IntConverter()
    expect(vector.writeJson(vector.readJson('-1,2, 3'))).toBe('-1,2,3')
    expect(vector.readJson('1.5,0,1')).toEqual({x: 0, y: -1, z: 0})
})

it('切换存档复用管理器, 写入失败恢复原存档, 其他槽位不受影响', () => {
    let blocked = false
    const saves = SaveManager.inst().open({
        load: () => null,
        now: () => 1,
        save: () => {
            if (blocked) throw Error('写入失败')
        }
    })
    expect(saves.create({name: 'A', seed: 1}).success).toBe(true)
    const inventory = InventoryManager.inst()
    const first = inventory.getCount(10001)
    const add = () => saves.mutate(() => inventory.add({itemId: 10001, count: 7}))
    expect(add().success).toBe(true)
    expect(inventory.getCount(10001)).toBe(first + 7)
    expect(saves.create({name: 'B', seed: 2}).success).toBe(true)
    const second = inventory.getCount(10001)
    blocked = true
    expect(add).toThrow('写入失败')
    expect(inventory.getCount(10001)).toBe(second)
    blocked = false
    expect(saves.load({name: 'A'}).success).toBe(true)
    expect(InventoryManager.inst()).toBe(inventory)
    expect(inventory.getCount(10001)).toBe(first + 7)
})

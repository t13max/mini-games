import {expect, it} from 'vitest'
import original from './fixtures/csharp-save-v4.json'
import {GameSession} from '../core/GameSession.ts'
import {InventoryManager} from '../core/gameplay/inventory/InventoryManager.ts'
import {gameplay, releaseGameplay} from '../core/service/GameplayService.ts'
import {vanillaTables} from '../core/template/GameTables.ts'
import {RandomUtils} from '../core/random/RandomUtils.ts'
import {createNew} from '../core/gameplay/save/SaveCodec.ts'
import {IntMapConverter} from '../core/converter/IntMapConverter.ts'
import {Vector3IntConverter} from '../core/converter/Vector3IntConverter.ts'

it('原版 v4 单档往返, 失败写入和版本不匹配不覆盖当前存档', () => {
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
    const session = new GameSession(host)
    expect(session.saves.importSave({json: '\uFEFF' + JSON.stringify(original)})).toEqual({
        success: true,
        data: original.Name
    })
    const snapshot = session.saves.getCurrent()!
    snapshot.Daily.Stamina = 0
    snapshot.Tower.Level = 0
    expect(session.saves.getCurrent()).toMatchObject({Daily: {Stamina: 96}, Tower: {Level: 3}})
    const result = session.saves.exportSave()
    if (!result.success) throw Error(result.message)
    expect(JSON.parse(result.data)).toEqual(original)
    const before = structuredClone(value)
    for (const data of [
        original,
        {...original, Name: 'future', Version: 5},
        {...original, Name: 'broken', ItemMap: null}
    ]) {
        expect(session.saves.importSave({json: JSON.stringify(data)}).success).toBe(false)
    }
    blocked = true
    expect(() => session.saves.delete({name: original.Name})).toThrow('写入失败')
    expect(session.getOverview()).toMatchObject({name: original.Name, stamina: 96, towerLevel: 3})
    expect(value).toEqual(before)
    blocked = false
    expect(session.saves.writeCurrent().success).toBe(true)
    expect(session.saves.delete({name: original.Name}).success).toBe(true)
    expect(session.getOverview()).toBeUndefined()
    expect(new GameSession(host).saves.getAll()).toEqual([])
})

it('同一快照共享服务和随机序列, 隔离副本和修改种子后各自恢复', () => {
    const save = createNew('A', 42, 1)
    const copy = structuredClone(save)
    const inventory = gameplay(save, vanillaTables, InventoryManager)
    expect(gameplay(save, vanillaTables, InventoryManager)).toBe(inventory)
    expect(gameplay(copy, vanillaTables, InventoryManager)).not.toBe(inventory)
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
    releaseGameplay(save, vanillaTables)
    expect(gameplay(save, vanillaTables, InventoryManager)).not.toBe(inventory)
})

it('原版转换器保留键顺序, 重复键报错, 非法坐标使用无效高度', () => {
    const map = new IntMapConverter()
    expect(map.writeJson(map.readJson('2, 1,3'))).toBe('2,1,3')
    expect(() => map.readJson('1,1')).toThrow()
    const vector = new Vector3IntConverter()
    expect(vector.writeJson(vector.readJson('-1,2, 3'))).toBe('-1,2,3')
    expect(vector.readJson('1.5,0,1')).toEqual({x: 0, y: -1, z: 0})
})

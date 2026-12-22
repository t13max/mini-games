import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {expect, it} from 'vitest'
import {dungeonCommand} from '../cli/DungeonCommand.ts'
import {GameSession} from '../core/GameSession.ts'
import {getChallengeData, getMonsterLevel, type DungeonTables} from '../core/gameplay/dungeon/DungeonChallenge.ts'
import type {DungeonBattleData, SaveData} from '../core/data/Datas.ts'
import {dungeonTables} from '../core/template/BattleTables.ts'
import {createNew} from '../core/gameplay/save/SaveCodec.ts'

// 原版 CLI 种子 42, 选骑士后按副本编号逐一预览, 保存 DungeonBattleMap.
const original: Record<number, DungeonBattleData> = JSON.parse(
    gunzipSync(readFileSync(new URL('./fixtures/csharp-dungeon.json.gz', import.meta.url))).toString()
)

it('全部关卡的每场敌阵, 主题, 等级比例和怪物顺序与原版一致', () => {
    const save = createNew('Cli', 42, 1)
    expect(Object.keys(original)).toHaveLength(160)
    for (const row of dungeonTables.DungeonTemplate) {
        const result = getChallengeData(save, row.Id, dungeonTables)
        expect(result, String(row.Id)).toEqual({success: true, data: original[row.Id]})
    }
    expect(save.DungeonBattleMap).toEqual(original)
    expect(save.RandomCount).toBe(12)
    expect(getMonsterLevel(5, 90)).toBe(5)
    expect(getMonsterLevel(5, 89)).toBe(4)
    expect(getMonsterLevel(1, 1)).toBe(1)
})

it('固定敌阵跨进程读取, 重复预览不写入, 配置失效不覆盖原档', () => {
    let writes = 0
    let data: {slots: SaveData[]} | null = null
    const host = {
        now: () => 1,
        load: () => data,
        save: (value: unknown) => {
            writes++
            data = structuredClone(value as typeof data)
        }
    }
    const load = () => new GameSession(host)
    load().saves.create({name: 'Cli', seed: 42})
    const reject = (message: string): never => {
        throw Error(message)
    }
    expect(dungeonCommand('dgn prg 1', load(), reject)).toContain('解锁至第 1 层')
    const preview = dungeonCommand('dgn pre 10005', load(), reject)
    expect(preview).toContain('第 3 场  护盾治疗 #200035')
    expect(writes).toBe(3)
    expect(dungeonCommand('dungeon preview 10005', load(), reject)).toBe(preview)
    const tables: DungeonTables = structuredClone(dungeonTables)
    tables.DungeonTemplate.find(row => row.Id === 10005)!.EnemyLevelRates[0] = 50
    expect(() => dungeonCommand('dgn pre 10005', load(), reject, tables)).toThrow('等级比例已经失效')
    expect(() => dungeonCommand('dgn pre 99999', load(), reject)).toThrow('副本不存在')
    expect(writes).toBe(3)
    expect(host.load()!.slots[0]!.DungeonBattleMap[10005]).toEqual(original[10005])
})

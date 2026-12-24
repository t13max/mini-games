import {firstEmptyTeam, dungeonName} from '../web/ui/dungeon/dungeonDisplay.ts'
import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {expect, it} from 'vitest'
import {dungeonCommand} from '../tools/cli/command/DungeonCommand.ts'
import {DungeonManager, type DungeonTables} from '../gameplay/dungeon/DungeonManager.ts'
import type {SaveData} from '../gameplay/data/Datas.ts'
import {SaveManager} from '../gameplay/save/SaveManager.ts'

it('战前布阵定位当前玩法首支空队, 忽略其他玩法和超出场次的队伍', () => {
    const rows = getVanillaTables().DungeonTemplate
    const dungeon = rows.find(row => row.Type === 1 && row.BattleCount === 2)!
    expect(dungeonName(dungeon.Type, rows)).toBe('金币')
    const first = {type: 1, index: 1, positions: {0: 1}}
    const second = {type: 1, index: 2, positions: {4: 2}}
    expect(firstEmptyTeam([], dungeon)).toBe(1)
    expect(firstEmptyTeam([first, {...second, type: 2}, {...second, positions: {}}], dungeon)).toBe(2)
    expect(firstEmptyTeam([first, second], dungeon)).toBeUndefined()
})

it('主线两路的主题池互斥, 首通奖励一致, 路线资源不同', () => {
    const tables = getVanillaTables()
    const themes = new Map(tables.EnemyGroupTemplate.map(row => [row.Id, row.Theme]))
    for (const floor of tables.TowerTemplate) {
        const nodes = floor.NodeIds.map(id => tables.TowerNodeTemplate.find(row => row.Id === id)!)
        expect(nodes).toHaveLength(2)
        const pools = nodes.map(node =>
            tables.DungeonTemplate.find(row => row.Id === node.DungeonId)!.EnemyGroupIds.map(id => themes.get(id))
        )
        expect(pools[0]!.some(theme => pools[1]!.includes(theme))).toBe(false)
        expect(nodes[0]!.FirstClearRewardId).toBe(nodes[1]!.FirstClearRewardId)
        expect(nodes[0]!.RewardId).not.toBe(nodes[1]!.RewardId)
    }
})

it('全部关卡固定敌阵的场次数和等级取整符合配置', () => {
    const save = SaveManager.inst().createNew('Cli', 42, 1)
    const tables = getVanillaTables()
    for (const row of getVanillaTables().DungeonTemplate) {
        const result = DungeonManager.inst().getChallengeData(row.Id, getVanillaTables(), save)
        if (!result.success) throw Error(result.message)
        expect(result.data.Encounters).toHaveLength(row.BattleCount)
        expect(save.DungeonBattleMap[row.Id]).toEqual(result.data)
    }
    expect(Object.keys(save.DungeonBattleMap)).toHaveLength(tables.DungeonTemplate.length)
    expect(save.RandomCount).toBe(12)
    expect(DungeonManager.inst().getMonsterLevel(5, 90)).toBe(5)
    expect(DungeonManager.inst().getMonsterLevel(5, 89)).toBe(4)
    expect(DungeonManager.inst().getMonsterLevel(1, 1)).toBe(1)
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
    const load = () => SaveManager.inst().open(host)
    load().create({name: 'Cli', seed: 42})
    const reject = (message: string): never => {
        throw Error(message)
    }
    const run = (command: string, tables?: DungeonTables) => {
        load()
        return dungeonCommand(command, reject, tables)
    }
    expect(run('dgn prg 1')).toContain('解锁至第 1 层')
    const preview = run('dgn pre 10005')
    const saved = structuredClone(host.load()!.slots[0]!.DungeonBattleMap[10005])
    expect(preview).toContain('第 3 场  护盾治疗 #200035')
    expect(writes).toBe(3)
    expect(run('dungeon preview 10005')).toBe(preview)
    const tables: DungeonTables = structuredClone(getVanillaTables())
    tables.DungeonTemplate.find(row => row.Id === 10005)!.EnemyLevelRates[0] = 50
    expect(() => run('dgn pre 10005', tables)).toThrow('等级比例已经失效')
    expect(() => run('dgn pre 99999')).toThrow('副本不存在')
    expect(writes).toBe(3)
    expect(host.load()!.slots[0]!.DungeonBattleMap[10005]).toEqual(saved)
})

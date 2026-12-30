import {CombatSession} from '../web/ui/combat/CombatSession.ts'
import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {SaveManager} from '../gameplay/save/SaveManager.ts'
import {PlayerManager} from '../gameplay/player/PlayerManager.ts'
import {FormationManager} from '../gameplay/formation/FormationManager.ts'
import {DungeonManager} from '../gameplay/dungeon/DungeonManager.ts'
import {TowerManager} from '../gameplay/tower/TowerManager.ts'
import {ErrorCode} from '../gameplay/defines/ErrorCode.ts'
import {DataManager} from '../gameplay/data/DataManager.ts'
import {CombatSeriesManager} from '../gameplay/combat/CombatSeriesManager.ts'
import {expect, it} from 'vitest'
import type {SaveData} from '../gameplay/data/Datas.ts'
import {dungeonCommand} from '../tools/cli/command/DungeonCommand.ts'
import {rosterCommand} from '../tools/cli/command/RosterCommand.ts'
import {equipmentCommand} from '../tools/cli/command/EquipmentCommand.ts'

function start() {
    let data: {slots: SaveData[]} | null = null
    const host = {
        now: () => 1,
        load: () => data,
        save: (value: unknown) => {
            data = structuredClone(value as typeof data)
        }
    }
    const load = () => SaveManager.inst().open(host)
    const slot = () => data!.slots[0]!
    const game = load()
    game.create({name: 'Cli', seed: 42})
    PlayerManager.inst().selectStarterUnit({templateId: 1001})
    const reject = (message: string): never => {
        throw Error(message)
    }
    const run = (command: string) => {
        load()
        const result =
            dungeonCommand(command, reject) ?? rosterCommand(command, reject) ?? equipmentCommand(command, reject)
        expect(result, command).toBeTruthy()
        return result
    }
    return {run, load, slot}
}

it('一键布阵只重排当前队, 不升级和消耗资源, 无人可用时保留存档', () => {
    const {run, slot, load} = start()
    const before = structuredClone(slot())
    expect(() => run('frm auto 100 2')).toThrow('没有可上阵的角色')
    expect(slot()).toEqual(before)
    for (const id of [1002, 1009, 1017, 1028, 1005]) run('u new ' + id)
    const units = structuredClone(slot().UnitMap)
    run('frm auto 100 2')
    const teams = slot().FormationMap[100]!.Teams
    expect(teams[0]!.UnitIdMap).toEqual({0: 1})
    expect(Object.values(teams[1]!.UnitIdMap).sort()).toEqual([2, 3, 4, 5, 6])
    expect(slot().UnitMap).toEqual(units)
    expect(slot().ItemMap).toEqual(before.ItemMap)
    const saved = structuredClone(slot())
    load()
    expect(FormationManager.inst().recommend({type: 100, teamIndex: 4}).success).toBe(false)
    expect(slot()).toEqual(saved)
})

it('新档只用开局十连和经验胶囊就能解锁并打通首个经验本', () => {
    const {run, slot} = start()
    run('draw ten')
    run('frm auto 100 1')
    const positions = slot().FormationMap[100]!.Teams[0]!.UnitIdMap
    expect(Object.keys(positions)).toHaveLength(5)
    for (const id of Object.values(positions)) run('pro lvl ' + id + ' 5')
    expect(slot().ItemMap[10003]).toBe(10)
    run('twr run 10001 123')
    run('twr run 10005 124')
    expect(slot().Tower.Level).toBe(3)
    expect(slot().ItemMap).toMatchObject({10003: 20, 10001: 500})
    run('frm auto 2 1')
    run('dgn run 10006 125')
    expect(slot().DungeonMap[2]!.ClearedIds).toContain(10006)
    expect(slot().ItemMap[10003]).toBeGreaterThanOrEqual(50)
    expect(slot().Daily).toMatchObject({Day: 1, Stamina: 114})
})

const setup = [
    'inv add 10003 100000',
    'u new 1002',
    'u new 1009',
    'u new 1017',
    'u new 1028',
    'pro lvl 1 30',
    'pro lvl 2 30',
    'pro lvl 3 30',
    'pro lvl 4 30',
    'pro lvl 5 30',
    'frm set 100 1 0:1,1:2,2:3,3:4,4:5',
    'frm set 1 1 0:1,1:2,2:3,3:4,4:5'
]

it('两层主线, 金币首通和三次扫荡后保留首通和扫荡收益', () => {
    const {run, slot} = start()
    setup.forEach(run)
    run('twr gen')
    expect(run('tower preview 10001')).toContain('第 1 场')
    run('twr run 10001 123')
    run('twr run 10004 124')
    run('dgn run 10001 125')
    run('dgn swp 10001 3')
    expect(() => run('dgn run 10002 126')).toThrow('主线通关层数不足')
    expect(slot()).toMatchObject({
        Tower: {Level: 3, FirstClearedNodeIds: [10001, 10004]},
        Daily: {Stamina: 96},
        ItemMap: {10001: 16000, 10015: 170},
        RandomCount: 16
    })
    expect(slot().DungeonMap[1]!.BestDurationMap[10001]).toBeGreaterThan(0)
})

it('未解锁, 扫荡未首通, 体力不足均不改档. 战败扣体力, 不发奖', () => {
    const {run, slot, load} = start()
    const before = structuredClone(slot())
    expect(() => run('dgn run 10001')).toThrow('主线通关层数不足')
    expect(() => run('dgn sweep 10001')).toThrow('副本尚未通关')
    expect(() => run('tower run 10005')).toThrow('不在当前路线')
    expect(slot()).toEqual(before)
    load()
    const result = TowerManager.inst().runCurrent({nodeId: 10001, seed: 123}, getVanillaTables())
    expect(result).toMatchObject({success: true, data: {Series: {PlayerWon: false}}})
    expect(slot().Tower.Level).toBe(1)
    expect(slot().Tower.NodeIds).toHaveLength(2)
    expect(slot().Daily.Stamina).toBe(120)
    const tables = structuredClone(getVanillaTables())
    tables.DungeonTemplate[0] = {...tables.DungeonTemplate[0]!, RequiredTowerLevel: 0}
    load()
    const fight = DungeonManager.inst().run({dungeonId: 10001}, tables)
    expect(fight).toMatchObject({success: true, data: {Series: {PlayerWon: false}}})
    expect(slot().ItemMap).toEqual(before.ItemMap)
    expect(slot().Daily.Stamina).toBe(114)
    expect(slot().RandomCount).toBe(15)
    const after = structuredClone(slot())
    tables.DungeonTemplate[0] = {...tables.DungeonTemplate[0]!, StaminaCost: 115}
    load()
    expect(DungeonManager.inst().run({dungeonId: 10001}, tables)).toMatchObject({
        success: false,
        message: '体力不足'
    })
    expect(slot()).toEqual(after)
})

// 与原版临时测试档相同, 在两层主线样本上设置已解锁进度, 复制三支满级觉醒队.
it('固定种子三连战的战斗编号, 帧数, 击杀数和总耗时稳定', () => {
    const {run, slot, load} = start()
    setup.forEach(run)
    for (const command of ['twr run 10001 123', 'twr run 10004 124', 'dgn run 10001 125', 'dgn swp 10001 3'])
        run(command)
    const save = slot()
    save.Tower.Level = 21
    // 固定原版三连战开始时的实例编号, 避免前两层敌方人数影响战报对照.
    save.NextInstanceId = 124
    save.DungeonMap[1]!.UnlockedLevel = 5
    const teams = save.FormationMap[1]!.Teams
    teams.length = 0
    for (let i = 0; i < 3; i++) {
        const positions: Record<number, number> = {}
        for (let k = 1; k <= 5; k++) {
            const unit = save.UnitMap[k]!
            const id = i * 5 + k
            const template = getVanillaTables().UnitTemplate.find(row => row.Id === unit.TemplateId)!
            save.UnitMap[id] = {...structuredClone(unit), Id: id, Level: 60, Stage: 2, Quality: 6 - template.Star}
            positions[k - 1] = id
        }
        teams.push({TeamIndex: i + 1, UnitIdMap: positions})
    }
    load()
    const result = DungeonManager.inst().run({dungeonId: 10005, seed: 987}, getVanillaTables())
    if (!result.success) throw Error(result.message)
    expect(result.battles.map(({result: r}) => [r.CombatId, r.Seed, r.TickCount, r.KillCount])).toEqual([
        [124, 1655105663, 766, 5],
        [299, 532832388, 643, 5],
        [450, 1953079473, 1137, 0]
    ])
    const report = result.battles[2]!.result.Report
    // 第三队面对牧师的群体治疗未能击杀敌人, 不应结算通关奖励.
    expect(result.battles[2]!.result.PlayerWon).toBe(false)
    expect(report.Entries).toHaveLength(4465)
    expect(report.PositionFrames).toHaveLength(3390)
    expect(report.Entries[493]).toMatchObject({Tick: 170, SourceUnitId: 477, SkillId: 10022})
    expect(result.data.Series.TotalDuration).toBe(Math.fround(84.866402))
    expect(slot()).toMatchObject({
        NextInstanceId: 882,
        RandomCount: 16,
        Daily: {Stamina: 90},
        ItemMap: {10001: 16000, 10015: 170}
    })
})

it('跨队限制和连战失败中止, 失败不发首通奖励', () => {
    const {slot, load, run} = start()
    const tables = structuredClone(getVanillaTables())
    tables.DungeonTemplate[0] = {
        ...tables.DungeonTemplate[0]!,
        BattleCount: 2,
        EnemyLevelRates: [100, 92],
        RequiredTowerLevel: 0
    }
    const fight = () => {
        load()
        return DungeonManager.inst().run({dungeonId: 10001, seed: 35}, tables)
    }
    const before = structuredClone(slot())
    expect(fight()).toMatchObject({success: false, message: '第 2 队尚未完成布阵'})
    expect(slot()).toEqual(before)
    run('u new 1002')
    run('frm set 1 2 0:2')
    const result = fight()
    if (!result.success) throw Error(result.message)
    expect(result.data.Series.PlayerWon).toBe(false)
    expect(result.battles).toHaveLength(1)
    expect(slot().Daily.Stamina).toBe(114)
    expect(slot().DungeonMap[1]?.ClearedIds).toEqual([])
})

it('快速扫荡包含临界值, 只重复普通奖励, 不改最快时间', () => {
    const {slot, load, run} = start()
    setup.forEach(run)
    run('twr run 10001 123')
    run('twr run 10004 124')
    run('dgn run 10001 125')
    const tables = structuredClone(getVanillaTables())
    const best = slot().DungeonMap[1]!.BestDurationMap[10001]!
    tables.DungeonTemplate[0] = {...tables.DungeonTemplate[0]!, SweepFastDuration: best, SweepFastBonusCount: 2}
    const before = structuredClone(slot())
    const sweep = (count: number) => {
        load()
        return DungeonManager.inst().sweep({dungeonId: 10001, count}, tables)
    }
    expect(sweep(0).success).toBe(false)
    expect(sweep(20).success).toBe(false)
    expect(slot()).toEqual(before)
    expect(sweep(2).success).toBe(true)
    expect(slot().ItemMap).toEqual({...before.ItemMap, 10001: before.ItemMap[10001]! + 24000})
    expect(slot().DungeonMap[1]!.BestDurationMap[10001]).toBe(best)
    expect(slot().DungeonMap[1]!.ClearCountMap[10001]).toBe(3)
})

it('三支满级满命队伍从第一层连续挑战至第三十层, 最后一层之后不再生成节点', () => {
    const {run, slot, load} = start()
    setup.forEach(run)
    for (let i = 0; i < 2; i++) {
        for (const id of [1001, 1002, 1009, 1017, 1028]) run('u new ' + id)
        run('frm set 100 ' + (i + 2) + ' ' + [0, 1, 2, 3, 4].map(k => k + ':' + (6 + i * 5 + k)).join(','))
    }
    for (const unit of Object.values(slot().UnitMap)) {
        const template = getVanillaTables().UnitTemplate.find(row => row.Id === unit.TemplateId)!
        Object.assign(unit, {Level: 60, Quality: 6 - template.Star, Stage: 2, Constellation: 6})
    }
    for (const preset of [10001, 10002, 10003, 10004, 10005, 10006]) {
        const first = slot().NextInstanceId
        run('eq pre ' + preset + ' 15')
        for (let id = 1; id <= 15; id++) run('eq put ' + id + ' ' + (first + id - 1))
    }
    for (let level = 1; level <= 30; level++) {
        run('tower generate')
        const ids = slot().Tower.NodeIds
        expect(ids).toHaveLength(2)
        for (const id of ids) {
            load()
            const battle = TowerManager.inst().runCurrent({nodeId: id, seed: 123}, getVanillaTables())
            if (!battle.success) throw Error(battle.message)
            if (battle.data.Series.PlayerWon) {
                expect(battle.battles).toHaveLength(Math.ceil(level / 10))
                break
            }
        }
        expect(slot().Tower.Level, '主线第 ' + level + ' 层').toBe(level + 1)
    }
    expect(slot().Tower.SelectedNodeIds).toHaveLength(30)
    expect(slot().Daily.Stamina).toBe(120)
    expect(() => run('tower generate')).toThrow('塔层配置不完整')
}, 30000)

it('连续战斗拒绝非法队伍数和空敌阵, 不消耗随机序列', () => {
    const {slot} = start()
    const save = slot()
    const before = save.RandomCount
    const data = DataManager.inst()
    data.setCurrent(save)
    const formations = FormationManager.inst()
    for (const count of [0, 4]) {
        expect(formations.getTeamUnitData(1, count, 5)).toMatchObject({
            success: false,
            errorCode: ErrorCode.InvalidState
        })
    }
    const series = CombatSeriesManager.inst()
    expect(series.plan(10001, [], [], 0, getVanillaTables(), getVanillaTables())).toMatchObject({
        success: false,
        errorCode: ErrorCode.InvalidArgument
    })
    expect(save.RandomCount).toBe(before)
})

it('实时挑战在最后一场结束后才结算, 退出不写档, 不能重复领取', () => {
    const {run, load, slot} = start()
    setup.forEach(run)
    const before = structuredClone(slot())
    const begin = () => {
        load()
        const plan = TowerManager.inst().begin({nodeId: 10001, seed: 123}, getVanillaTables())
        if (!plan.success) throw Error(plan.message)
        return plan.data
    }
    const cancelled = begin()
    expect(DataManager.inst().save).toEqual(before)
    const live = new CombatSession(cancelled.series.next())
    live.start()
    live.advance(0.1)
    live.dispose()
    expect(cancelled.complete().success).toBe(false)
    expect(slot()).toEqual(before)
    const {series, complete} = begin()
    while (!series.finished) {
        const session = new CombatSession(series.next())
        session.start()
        session.advance(0, true)
        session.dispose()
        series.collect()
    }
    expect(slot()).toEqual(before)
    load()
    expect(complete().success).toBe(true)
    expect(slot().Tower.Level).toBe(2)
    expect(complete().success).toBe(false)
    run('twr run 10004 124')
    load()
    const dungeon = DungeonManager.inst().begin({dungeonId: 10001, seed: 125}, getVanillaTables())
    if (!dungeon.success) throw Error(dungeon.message)
    dungeon.data.series.run()
    expect(slot().Daily.Stamina).toBe(120)
    load()
    expect(dungeon.data.complete().success).toBe(true)
    expect(slot().Daily.Stamina).toBe(114)
})

it('挑战进行中其他窗口保存进度后, 拒绝用旧挑战覆盖新进度', () => {
    const {run, slot, load} = start()
    const plan = TowerManager.inst().begin({nodeId: 10001, seed: 123}, getVanillaTables())
    if (!plan.success) throw Error(plan.message)
    plan.data.series.run()
    run('inv add 10003 123')
    const latest = structuredClone(slot())
    load()
    expect(plan.data.complete()).toMatchObject({success: false, errorCode: ErrorCode.InvalidState})
    expect(slot()).toEqual(latest)
})

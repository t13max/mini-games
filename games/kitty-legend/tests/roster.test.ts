import {PromotionManager} from '../gameplay/promotion/PromotionManager.ts'
import {DataManager} from '../gameplay/data/DataManager.ts'
import {SaveManager} from '../gameplay/save/SaveManager.ts'
import {PlayerManager} from '../gameplay/player/PlayerManager.ts'
import {FormationManager} from '../gameplay/formation/FormationManager.ts'
import {UnitManager} from '../gameplay/unit/UnitManager.ts'
import {combatCommand} from '../tools/cli/command/CombatCommand.ts'
import {prepareTraining} from '../gameplay/combat/scenario/CombatScenario.ts'
import {runCombat} from '../gameplay/combat/scenario/CombatFactory.ts'
import {expect, it} from 'vitest'
import type {SaveData} from '../gameplay/data/Datas.ts'
import {rosterCommand} from '../tools/cli/command/RosterCommand.ts'
import {equipmentCommand} from '../tools/cli/command/EquipmentCommand.ts'

function start() {
    let slots: {slots: SaveData[]} | null = null
    const host = {
        now: () => 1,
        load: () => slots,
        save: (data: unknown) => {
            slots = structuredClone(data as typeof slots)
        }
    }
    const load = () => SaveManager.inst().open(host)
    const game = load()
    game.create({name: 'Cli', seed: 42})
    PlayerManager.inst().selectStarterUnit({templateId: 1001})
    const reject = (message: string): never => {
        throw Error(message)
    }
    const run = (command: string) => {
        load()
        const result = rosterCommand(command, reject) ?? equipmentCommand(command, reject)
        expect(result, command).toBeTruthy()
    }
    return {load, run, slot: () => slots!.slots[0]!}
}

// 各组均在原版 Cli.dll shell 建档, 选骑士后执行对应命令. 每条 TS 命令都重新读档.
const groups = [
    [
        'draw ten',
        'inventory add 10002 100',
        'draw ten',
        'draw ten',
        'draw ten',
        'draw ten',
        'draw ten',
        'draw ten',
        'draw ten',
        'draw ten',
        'draw ten',
        'draw ten',
        'inventory add 10005 1',
        'draw one 10001 10005',
        'inventory add 10015 1600',
        'draw ten 10002 --allow-diamond'
    ],
    [
        'gm execute duplicate 1 9',
        'promote constellation 1',
        'promote convert 1 5',
        'promote quality 1',
        'inventory add 10007 25',
        'inventory add 10009 25',
        'inventory add 10008 15',
        'inventory add 10012 15',
        'promote stage 1',
        'promote stage 1',
        'promote level 1 10'
    ],
    [
        'unit create 1002',
        'unit create 1009',
        'unit create 1010',
        'formation set 1 1 0:1,2:2',
        'formation set 1 2 1:3,4:4',
        'equip preset 10001',
        'equip wear 1 5',
        'accessory create 10001',
        'accessory wear 2 6',
        'inventory add 10003 5000',
        'inventory add 10016 36',
        'promote quality 1',
        'promote level 1 45',
        'promote quality 2',
        'promote level 2 45',
        'promote quality 3',
        'promote level 3 45',
        'promote quality 4',
        'promote level 4 45',
        'promote compose 10001 4,2,1,3'
    ]
]

it.each(['121 抽与卡池切换', '升星进化觉醒与命座', '消耗开局角色合成和多队清理'].map((name, i) => ({name, i})))(
    '$name 后核对角色数量和随机序列',
    ({i}) => {
        const {run, slot, load} = start()
        groups[i]!.forEach(run)
        expect(Object.keys(slot().UnitMap)).toHaveLength([21, 1, 1][i]!)
        expect(slot().RandomCount).toBe([133, 12, 12][i])
        expect(slot().NextInstanceId).toBe([22, 2, 8][i])
        load()
        expect(PlayerManager.inst().selectStarterUnit({templateId: 1002}).success).toBe(false)
    }
)

it('直接进阶时后续材料不足不会提前扣除第一种材料', () => {
    const {run, load} = start()
    run('inv add 10007 25')
    load()
    const save = DataManager.inst().save
    const before = {...save.ItemMap}
    expect(PromotionManager.inst().advanceStage({unitId: 1}).success).toBe(false)
    expect(save.ItemMap).toEqual(before)
})

it('多材料不足, 重复布阵, 非法合成和抽卡失败保持原快照', () => {
    const {run, slot} = start()
    run('inv add 10007 25')
    run('inv add 10015 1600')
    run('drw one')
    const before = structuredClone(slot())
    for (const command of [
        'pro stg 1',
        'pro con 1',
        'pro lvl 1 41',
        'pro cmp 10001 1,1',
        'frm set 1 2 0:1',
        'frm set 1 1 0:1,1:1',
        'frm set 1 1 5:2',
        'frm set 1 1 0:1,0:2',
        'drw ten',
        'drw one 10002 10005'
    ]) {
        expect(() => run(command), command).toThrow()
        expect(slot()).toEqual(before)
    }
    run('drw ten --allow-diamond')
    expect(slot().ItemMap[10002]).toBe(9)
    expect(slot().ItemMap[10015]).toBeUndefined()
})

it('重复角色按初始星级转换, 六命后拒绝升命座, 移除最后一个角色后仍能读档', () => {
    const {run, load, slot} = start()
    run('gm exe dup 1 13')
    run('pro cvt 1 5')
    run('pro qua 1')
    run('pro cvt 1 1')
    expect(slot().ItemMap[10016]).toBe(3)
    for (let i = 0; i < 6; i++) run('pro con 1')
    expect(() => run('pro con 1')).toThrow('上限')
    run('u rm 1')
    load()
    expect(PlayerManager.inst().getGameOverview()?.units).toEqual([])
    run('u new 1002 2')
    run('frm set 1 1 0:2,4:3')
    load()
    expect(PlayerManager.inst().getGameOverview()?.units).toHaveLength(2)
})

it('队伍试战保留空位和各自配装, 不改变库存或随机进度', () => {
    const {run, load, slot} = start()
    run('u new 1002')
    run('eq pre 10001 2')
    run('eq put 1 3')
    run('eq put 2 4')
    run('frm set 1 1 0:2,3:1')
    const before = structuredClone(slot())
    load()
    const team = UnitManager.inst().getTeamLoadout({type: 1, teamIndex: 1})!
    const {request, tables} = prepareTraining(team)
    expect(request.Units).toHaveLength(4)
    expect(request.Units[0]).toMatchObject({TemplateId: 1002, Position: '1|0|-4.5', EquipPresetIds: [-4]})
    expect(request.Units[1]).toMatchObject({TemplateId: 1001, Position: '2|0|-6.5', EquipPresetIds: [-3]})
    expect(JSON.parse(combatCommand(['combat', 'team', '1', '1', '--json']))).toEqual(runCombat(request, tables))
    expect(() => combatCommand(['combat', 'team', '1', '2'])).toThrow('队伍为空')
    expect(slot()).toEqual(before)
})

it('拒绝队内和跨队重复布阵, 并按主城相同口径显示队员战力', () => {
    const {load, run} = start()
    run('u new 1002')
    const game = load()
    const before = PlayerManager.inst().getGameOverview()!
    expect(before.units.reduce((sum, unit) => sum + unit.power, 0)).toBe(before.power)
    const change = (teamIndex: number, positions: Record<number, number>) =>
        game.mutate(() => FormationManager.inst().set({type: 1, teamIndex, positions}))
    expect(change(1, {0: 1, 1: 1}).success).toBe(false)
    expect(change(2, {0: 1}).success).toBe(false)
    load()
    expect(PlayerManager.inst().getGameOverview()!.teams).toEqual(before.teams)
    expect(change(1, {0: 2, 1: 1}).success).toBe(true)
    load()
    expect(
        PlayerManager.inst()
            .getGameOverview()!
            .teams.find(row => row.type === 1 && row.index === 1)?.positions
    ).toEqual({0: 2, 1: 1})
})

it('布阵查询返回指定队伍的协议快照, 修改位置不影响存档', () => {
    const {run, load} = start()
    run('u new 1002')
    load()
    const manager = FormationManager.inst()
    expect(manager.set({type: 1, teamIndex: 2, positions: {0: 2}}).success).toBe(true)
    const result = manager.get({type: 1, teamIndex: 2})
    if (!result.success) throw Error(result.message)
    expect(result.data.PositionUnitMap).toEqual({0: 2})
    result.data.PositionUnitMap[0] = 99
    result.data.Teams[0]!.PositionUnitMap[0] = 99
    expect(manager.getData(1)!.Teams.map(team => team.UnitIdMap[0])).toEqual([1, 2])
})

it('下阵最后一人移除该队, 不影响其他队伍且释放英雄', () => {
    const {run, load} = start()
    run('u new 1002')
    load()
    const manager = FormationManager.inst()
    expect(manager.set({type: 1, teamIndex: 2, positions: {0: 2}}).success).toBe(true)
    expect(manager.set({type: 1, teamIndex: 1, positions: {}}).success).toBe(true)
    expect(manager.getData(1)!.Teams.map(team => team.TeamIndex)).toEqual([2])
    expect(manager.set({type: 1, teamIndex: 2, positions: {0: 2, 1: 1}}).success).toBe(true)
})

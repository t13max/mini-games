import type {ExecuteGmReq, ExecuteGmResp, GrantAllGmReq, GrantAllGmResp} from '../../contracts/GmContracts.ts'
import type {GetGmCommandsReq} from '../../contracts/GmContracts.ts'
import {InventoryAction, EquipmentAction} from '../../defines/GameplayActions.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {gameplay} from '../../service/GameplayService.ts'
import {ServiceBase} from '../../service/ServiceBase.ts'
import {fail, type Result} from '../../service/Result.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {DungeonTables} from '../dungeon/DungeonChallenge.ts'
import type {SaveData} from '../../data/Datas.ts'
import {UnitManager} from '../unit/UnitManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {ShopManager} from '../shop/ShopManager.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import type {GmCommandResult, GmData} from '../../contracts/GmContracts.ts'

const definitions = [
    ['help', 'h', 'help', '显示全部 GM 命令'],
    ['item', 'itm', 'item <ID> <数量> | item add|set|remove <ID> <数量>', '增加, 设置或移除道具'],
    ['unit', 'u', 'unit <模板ID> [数量]', '创建玩家角色'],
    ['equip', 'eq', 'equip <模板ID> [数量]', '创建基础装备'],
    ['preset', 'pre', 'preset <装备预设ID> [数量]', '按预设创建确定属性的装备'],
    ['accessory', 'acc', 'accessory <模板ID> [数量]', '创建饰品'],
    ['reward', 'rwd', 'reward <奖励ID>', '直接领取奖励配置'],
    ['level', 'lvl', 'level <单位实例ID> <等级>', '无消耗设置角色等级'],
    ['quality', 'qua', 'quality <单位实例ID> <额外品质>', '设置角色额外品质'],
    ['stage', 'stg', 'stage <单位实例ID> <0-2>', '无消耗设置角色成长阶段'],
    ['constellation', 'con', 'constellation <单位实例ID> <0-6>', '设置角色命座'],
    ['duplicate', 'dup', 'duplicate <单位实例ID> <数量>', '设置重复角色数量'],
    ['dungeon', 'dgn', 'dungeon <类型> <等级> | dungeon unlock|clear|all|reset ...', '解锁, 通关或重置副本'],
    ['tower', 'twr', 'tower <层数> | tower set|all|reset ...', '跳转或重置爬塔进度'],
    ['stamina', 'sta', 'stamina set|add <数量>', '设置或增减体力'],
    ['day', 'day', 'day set <天数> | day reset [天数|all]', '设置游戏日或重置签到'],
    ['draw', 'drw', 'draw set <卡池ID> <总数> <四星计数> <五星计数> | draw reset <卡池ID|all>', '设置或重置抽卡计数'],
    ['unlimited', 'inf', 'unlimited <0|1>', '开关无限道具模式'],
    ['seed', 'sed', 'seed <随机种子>', '设置存档随机种子'],
    ['shop', 'shp', 'shop', '立即刷新商店'],
    ['save', 'sv', 'save', '立即写入当前存档'],
    ['awesome', 'god', 'awesome [材料数量]', '发放全部角色和全部材料']
] as const

type Command = (typeof definitions)[number][0]
type Handler = (args: string[], dungeons?: DungeonTables) => GmCommandResult
type Execute = (fn: (save: SaveData) => GmCommandResult) => Result<GmData>

function ok<T extends GmData>(data: T) {
    return {success: true as const, data: structuredClone(data)}
}

function integer(value: string) {
    return /^[+-]?\d+$/.test(value) && (Number(value) | 0) === Number(value)
}

function normalizeAction(action: string) {
    const names: Record<string, string> = {rm: 'remove', unl: 'unlock', clr: 'clear', rst: 'reset'}
    return names[action] ?? action
}

/**
 * GM 指令注册和执行. 仅修改当前本地存档, 复用普通玩法的事务与配置.
 */
export class GmManager extends ServiceBase {
    private readonly commands = new Map<string, Handler>()

    private readonly commandList = new Map<
        string,
        {command: string; alias: string; description: string; usage: string}
    >()

    constructor(private readonly apply: Execute, private readonly tables: GameTables) {
        super()
    }

    /**
     * 按原版注册顺序安装命令及简写.
     */
    override initialize() {
        if (this.commands.size) return
        for (const [command, alias, usage, description] of definitions) {
            const handler = (args: string[], dungeons?: DungeonTables) => {
                if (command === 'help')
                    return args.length ? fail(ErrorCode.InvalidArgument, 'GM 指令格式: help') : ok(this.getCommands())
                return this.apply(save => this.dispatch(command, args, save, usage, dungeons))
            }
            this.commandList.set(command, {command, alias, description, usage})
            this.commands.set(command, handler)
            this.commands.set(alias, handler)
        }
    }

    /**
     * 注销本次会话的所有命令.
     */
    override shutdown() {
        this.commands.clear()
        this.commandList.clear()
    }

    /**
     * 注册自定义 GM 指令. 卸载时仅释放本次注册.
     */
    register(name: string, command: Handler) {
        const key = name.trim().toLowerCase()
        if (!key || /\s/.test(key) || this.commands.has(key)) throw Error('GM 指令名无效或重复')
        this.commands.set(key, command)
        this.commandList.set(key, {command: key, alias: '', description: '扩展 GM 命令', usage: key})
        return () => {
            if (this.commands.get(key) !== command) return
            this.commands.delete(key)
            this.commandList.delete(key)
        }
    }

    /**
     * 按注册顺序获取指令帮助.
     */
    getCommands(_req: GetGmCommandsReq = {}) {
        return [...this.commandList.values()].map(row => ({...row}))
    }

    /**
     * 解析指令并返回真实的业务结果.
     */
    execute({commandLine}: ExecuteGmReq, dungeons?: DungeonTables): Result<ExecuteGmResp> {
        const [command, ...args] = commandLine.trim().split(/\s+/)
        const handler = this.commands.get(command!.toLowerCase())
        if (!handler) return fail(ErrorCode.InvalidArgument, 'GM 指令不存在, 使用 gm execute help 查看命令')
        const result = handler(args, dungeons)
        if (!result.success) return result
        const key = command!.toLowerCase()
        const full =
            this.commandList.get(key)?.command ??
            [...this.commandList.values()].find(row => row.alias === key)?.command ??
            key
        return ok({CommandLine: commandLine, Command: full, Data: result.data})
    }

    private dispatch(
        command: Command,
        args: string[],
        save: SaveData,
        usage: string,
        dungeons?: DungeonTables
    ): GmCommandResult {
        const invalid = () => fail(ErrorCode.InvalidArgument, 'GM 指令格式: ' + usage)
        const action = normalizeAction(args[0]?.toLowerCase() ?? '')
        const values = args.map(Number)
        const id = values[0]!
        const value = values[1]!
        const exact = (count: number) => args.length === count && args.every(integer)
        const tables = this.tables
        switch (command) {
            case 'unit':
            case 'equip':
            case 'preset':
            case 'accessory': {
                if (!exact(1) && !exact(2)) return invalid()
                const count = value ?? 1
                if (count <= 0) return fail(ErrorCode.InvalidArgument, '创建数量必须大于 0')
                const first = save.NextInstanceId
                const result =
                    command === 'unit'
                        ? gameplay(save, tables, UnitManager).create({templateId: id, count})
                        : gameplay(save, tables, EquipmentManager).changeEquipment({
                              action:
                                  command === 'equip'
                                      ? EquipmentAction.Create
                                      : command === 'preset'
                                        ? EquipmentAction.Preset
                                        : EquipmentAction.CreateAccessory,
                              id,
                              count
                          })
                if (!result.success) return result
                const map =
                    command === 'unit' ? save.UnitMap : command === 'accessory' ? save.AccessoryMap : save.EquipMap
                return ok(Array.from({length: count}, (_, i) => map[first + i]))
            }
            case 'item': {
                const verb = args.length === 2 ? 'add' : action
                const tail = args.length === 2 ? args : args.slice(1)
                if (tail.length !== 2 || !tail.every(integer)) return invalid()
                const item = Number(tail[0])
                const count = Number(tail[1])
                if (!tables.ItemTemplate.some(row => row.Id === item))
                    return fail(ErrorCode.TemplateNotFound, '道具模板不存在')
                if (verb === 'add')
                    return gameplay(save, tables, InventoryManager).changeItem({
                        action: InventoryAction.AddItem,
                        id: item,
                        count
                    })
                if (verb !== 'remove' && verb !== 'set') return invalid()
                if (count < 0 || (verb === 'remove' && !count)) return invalid()
                const remain = verb === 'set' ? count : (save.ItemMap[item] ?? 0) - count
                if (remain < 0) return fail(ErrorCode.ResourceNotEnough, '道具数量不足')
                if (remain) save.ItemMap[item] = remain
                else delete save.ItemMap[item]
                return ok({itemId: item, count: remain})
            }
            case 'reward':
                return exact(1) ? gameplay(save, tables, RewardManager).receive({rewardId: id}) : invalid()
            case 'level':
            case 'quality':
            case 'stage':
            case 'constellation':
            case 'duplicate': {
                if (!exact(2) || value < 0) return invalid()
                const unit = save.UnitMap[id]
                if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
                if (command === 'level' || command === 'quality') {
                    const template = tables.UnitTemplate.find(row => row.Id === unit.TemplateId)!
                    const quality = template.Star + (command === 'quality' ? value : unit.Quality)
                    const rule = tables.QualityRuleTemplate.find(row => row.Quality === quality)
                    if (!rule) return fail(ErrorCode.TemplateNotFound, '单位品质规则不存在')
                    if (command === 'level') {
                        if (value < 1 || value > rule.MaxLevel)
                            return fail(ErrorCode.InvalidArgument, '单位等级必须在 1 到 ' + rule.MaxLevel + ' 之间')
                        unit.Level = value
                    } else {
                        if (unit.Level > rule.MaxLevel)
                            return fail(ErrorCode.InvalidState, '当前等级超过目标品质的等级上限 ' + rule.MaxLevel)
                        unit.Quality = value
                    }
                } else if (command === 'stage' && value <= 2) unit.Stage = value
                else if (command === 'constellation' && value <= 6) unit.Constellation = value
                else if (command === 'duplicate') unit.DuplicateCount = value
                else return invalid()
                return ok(unit)
            }
            case 'stamina': {
                if (args.length !== 2 || !integer(args[1]!) || !['add', 'set'].includes(action)) return invalid()
                const next = action === 'add' ? save.Daily.Stamina + value : value
                if (next < 0 || next > 0x7fffffff) return fail(ErrorCode.InvalidArgument, '体力超出范围')
                save.Daily.Stamina = next
                return ok(save.Daily)
            }
            case 'day': {
                if (action === 'set' && args.length === 2 && integer(args[1]!)) {
                    if (!tables.SignInTemplate.some(row => row.Day === value))
                        return fail(ErrorCode.TemplateNotFound, '签到日期不存在')
                    save.Daily.Day = value
                } else if (action === 'reset' && args.length <= 2) {
                    if (args.length === 1 || args[1]!.toLowerCase() === 'all') save.Daily.SignedDays = []
                    else if (integer(args[1]!))
                        save.Daily.SignedDays = save.Daily.SignedDays.filter(day => day !== value)
                    else return invalid()
                } else return invalid()
                return ok(save.Daily)
            }
            case 'draw': {
                if (action === 'reset' && args.length === 2 && args[1]!.toLowerCase() === 'all') {
                    save.Draw.PoolMap = {}
                    return ok(save.Draw)
                }
                if (!args.slice(1).every(integer) || !tables.DrawPoolTemplate.some(row => row.Id === value))
                    return invalid()
                if (action === 'reset' && args.length === 2) delete save.Draw.PoolMap[value]
                else if (action === 'set' && args.length === 5 && values.slice(2).every(n => n >= 0)) {
                    save.Draw.PoolMap[value] = {
                        TotalCount: values[2]!,
                        FourStarPityCount: values[3]!,
                        FiveStarPityCount: values[4]!
                    }
                    save.DrawPoolId = value
                } else return invalid()
                return ok(save.Draw)
            }
            case 'unlimited':
                if (!exact(1) || (id !== 0 && id !== 1)) return invalid()
                save.Unlimited = id === 1
                return ok(save.Unlimited)
            case 'seed':
                if (!exact(1)) return invalid()
                save.Seed = id
                save.RandomCount = 0
                return ok(id)
            case 'shop':
                return args.length ? invalid() : gameplay(save, tables, ShopManager).refresh()
            case 'save':
                return args.length ? invalid() : ok(save.Name)
            case 'awesome':
                if (args.length && !exact(1)) return invalid()
                return this.grantAllData(save, id ?? 999999)
            case 'tower': {
                if (!dungeons) return fail(ErrorCode.TemplateNotFound, '缺少爬塔配置')
                if (args.length === 1 && action === 'reset') {
                    save.Tower = {Level: 1, NodeIds: [], SelectedNodeIds: [], FirstClearedNodeIds: []}
                    return ok(save.Tower)
                }
                const level = exact(1)
                    ? id
                    : action === 'set' && args.length === 2 && integer(args[1]!)
                      ? value
                      : action === 'all' && args.length === 1
                        ? Math.max(...dungeons.TowerTemplate.map(row => row.Level))
                        : undefined
                if (!level || !dungeons.TowerTemplate.some(row => row.Level === level))
                    return fail(ErrorCode.TemplateNotFound, '塔层不存在')
                save.Tower.Level = level
                save.Tower.NodeIds = []
                return ok(save.Tower)
            }
            case 'dungeon': {
                if (!dungeons) return fail(ErrorCode.TemplateNotFound, '缺少副本配置')
                const verb = exact(2) ? 'unlock' : action
                const tail = exact(2) ? args : args.slice(1)
                if (!tail.length || !integer(tail[0]!)) return invalid()
                const key = Number(tail[0])
                const rows = dungeons.DungeonTemplate.filter(row =>
                    verb === 'clear' ? row.Id === key : row.Type === key
                )
                if (!rows.length) return fail(ErrorCode.TemplateNotFound, '副本不存在')
                const type = rows[0]!.Type
                if (verb === 'reset' && tail.length === 1) {
                    delete save.DungeonMap[type]
                    return ok(type)
                }
                const progress = (save.DungeonMap[type] ??= {
                    Type: type,
                    ClearedIds: [],
                    BestDurationMap: {},
                    ClearCountMap: {},
                    UnlockedLevel: 1
                })
                const maxLevel = Math.max(...rows.map(row => row.Level))
                if (verb === 'unlock' && tail.length === 2 && integer(tail[1]!)) {
                    const level = Number(tail[1])
                    if (level < 1 || level > maxLevel) return invalid()
                    progress.UnlockedLevel = level
                } else if ((verb === 'all' && tail.length === 1) || (verb === 'clear' && tail.length <= 2)) {
                    const duration = Math.fround(Number(tail[1] ?? 1))
                    if (!Number.isFinite(duration) || duration <= 0) return invalid()
                    for (const row of rows.sort((a, b) => a.Level - b.Level)) {
                        if (!progress.ClearedIds.includes(row.Id)) progress.ClearedIds.push(row.Id)
                        progress.BestDurationMap[row.Id] = duration
                        progress.ClearCountMap[row.Id] = Math.max(1, progress.ClearCountMap[row.Id] ?? 0)
                    }
                    progress.UnlockedLevel =
                        verb === 'all' ? maxLevel + 1 : Math.max(progress.UnlockedLevel, maxLevel + 1)
                } else return invalid()
                return ok(progress)
            }
            default:
                return invalid()
        }
    }

    /**
     * 发放缺少的角色和全部材料, 已有数量更高时保留原值.
     */
    grantAll({itemCount}: GrantAllGmReq) {
        return this.apply(save => this.grantAllData(save, itemCount))
    }

    private grantAllData(save: SaveData, itemCount: number) {
        if (itemCount < 1) return fail(ErrorCode.InvalidArgument, '材料数量必须大于 0')
        const owned = new Set(Object.values(save.UnitMap).map(unit => unit.TemplateId))
        const missing = this.tables.UnitTemplate.filter(row => !owned.has(row.Id))
        if (save.NextInstanceId + missing.length > 0x7fffffff)
            return fail(ErrorCode.InvalidArgument, '实例编号超出范围')
        for (const template of missing) gameplay(save, this.tables, UnitManager).createData(template.Id)
        for (const item of this.tables.ItemTemplate)
            save.ItemMap[item.Id] = Math.max(save.ItemMap[item.Id] ?? 0, itemCount)
        return ok({
            AddedUnitCount: missing.length,
            ItemTypeCount: this.tables.ItemTemplate.length,
            ItemCount: itemCount
        } satisfies GrantAllGmResp)
    }
}

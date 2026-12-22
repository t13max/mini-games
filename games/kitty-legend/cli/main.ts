import {getGameOverview} from '../core/gameplay/player/GameOverviewQuery.ts'
import {SaveManager} from '../core/gameplay/save/SaveManager.ts'
import {PlayerManager} from '../core/gameplay/player/PlayerManager.ts'
import {GmManager} from '../core/gameplay/gm/GmManager.ts'
import {TemplateManager} from '../core/template/TemplateManager.ts'
import {ModManager} from '../core/mod/ModManager.ts'
import {templateTypes} from '../core/template/TemplateRegistry.ts'
import {ErrorCode, type FailureCode} from '../core/defines/ErrorCode.ts'
import {commandResponse} from './CommandOutput.ts'
import {commandHelp, normalizeArgs, catalogCommand} from './CommandRegistry.ts'
import {MechanismTestCommand} from './MechanismTestCommand.ts'
import * as Log from '../core/logging/Log.ts'
import {readFileSync, writeFileSync} from 'node:fs'
import {dungeonTables} from '../core/template/BattleTables.ts'
import {GameBootstrap} from '../core/GameBootstrap.ts'
import {dungeonCommand} from './DungeonCommand.ts'
import {shopCommand} from './ShopCommand.ts'
import {rosterCommand} from './RosterCommand.ts'
import {equipmentCommand} from './EquipmentCommand.ts'
import {combatCommand, parseCombatReport} from './CombatCommand.ts'
import {createCatalog} from '../core/gameplay/unit/UnitCatalogBuilder.ts'

import vanilla from '../mods/vanilla/mod.json'
import type {openMods} from './ModLoader.ts'
import {runScript} from './ScriptRunner.ts'

interface Options {
    args: string[]

    ask: (prompt: string) => Promise<string>

    load: () => unknown

    save: (data: unknown) => void
}

const HELP = `小猫猫传奇 · 开局与图鉴
  help <命令>        查看参数和简写, 支持 -s 存档、-q 静默、-j JSON
  combat verify all  验证全部机制战斗用例
  report parse <文件> [readable|full]  解析战报
  save create Cli 42 新建存档，种子可省略
  save list          查看存档
  save load Cli      加载存档
  save show          查看进度
  save write / save delete <名称>  保存当前进度或删除指定槽位
  save import <文件> / save export <文件>  导入或导出单个 v4 JSON, 不覆盖已有数据
  gm list            查看本地 GM 指令, gm execute <命令>
  script run <文件>  按行执行命令, 全部成功后保存 (scr run)
  starter select 1001 选择开局角色并保存
  unit list          查看已拥有的角色
  unit show 1 / unit create 1001 [数量] / unit remove 1  查看, 创建或移除角色
  draw show / draw one / draw ten  可追加卡池 ID 和特殊券 ID, --allow-diamond 允许替代消耗
  promote level 1 10 / promote stage 1 / promote quality 1  升级, 进阶, 升星
  promote constellation 1 / promote convert 1 2  升命座或转换重复角色
  promote compose 10001 1,2,3,4  消耗指定角色实例合成
  formation show 1 / formation units 1 / formation set 1 1 0:1,2:2  查询或设置阵容
  gm execute duplicate 1 9  测试设置重复角色数量
  inventory list     查看背包
  inventory show 10006 / inventory use 10006 1 / inventory consume 10006 1  查询, 使用或消耗道具
  inventory add 10004 2  测试发放道具
  equip list / accessory list  查看装备或饰品实例
  equip create 10001 / equip preset 10001 / accessory create 10001  创建实例, 可追加数量
  equip wear 1 2 / accessory wear 1 3  指定角色和物品实例
  equip takeoff 1 1 / accessory takeoff 1 3  按槽位卸装备, 按实例卸饰品
  equip enhance 2    强化一级
  equip remove 2 / accessory remove 3  删除未穿戴实例
  tower show / tower generate / tower preview 10001 / tower run 10001 [种子]  主线塔
  dungeon run 10001 [种子] / dungeon sweep 10001 [次数]  挑战或扫荡
  dungeon progress 1 / dungeon preview 10001  查看玩法进度或固定副本敌阵
  catalog dungeon    列出资源副本和主线路线
  catalog gift / catalog recharge  查看礼包和模拟充值商品
  recharge buy 10002 / gift buy 10001  本地模拟充值或花费钻石购买礼包
  player show / orders  查看开局进度或购买记录
  shop show / shop buy 1 / shop refresh  查看商店, 购买槽位或刷新
  daily show / daily sign / daily next  查看签到, 领取或进入下一游戏日
  reward preview 10101 / reward receive 10101  预览或直接发放奖励
  mod list           查看已加载的 Mod (-m <目录或 ZIP>)
  mod order <ID...>  保存下次启动的顺序 (-m <Mod 根目录>)
  mod lookup ItemTemplate amber:medal  查询内容编号
  starter list       查看开局候选
  catalog list       列出全部单位模板
  combat team 1 1    使用玩法 1 第 1 队试战, 可加 full 或 --json
  combat saved 1     使用当前角色实例配装单挑, 可加 full 或 --json
  combat run duel    可选 duel (1v1), pair (2v2), melee, ranged, marks, ult, storm, clash, ambush, revive, vow, power2, formation2, armory, thorns, aegis, parade 或 healing (3v3), choir, chain, balance, seeds, debug 或 army (5v5) 或 JSON 文件, 可加 full 或 --json
  catalog show 1001  查看单位属性和技能
  0                  返回大厅`

/**
 * Web 和 CLI 共用游戏逻辑. 只读查询不会自动创建玩家存档.
 */
export async function runCli(options: Options) {
    const quiet = Log.setQuiet(options.args.some(arg => arg === '--quiet' || arg === '-q'))
    try {
        await executeCliAsync(options)
    } catch (error) {
        if (options.args.some(arg => arg === '--json' || arg === '-j') && error instanceof Error) {
            const code = 'errorCode' in error ? error.errorCode : ErrorCode[ErrorCode.InvalidArgument]
            console.log(JSON.stringify({Success: false, ErrorCode: code, Message: error.message}))
        }
        throw error
    } finally {
        Log.setQuiet(quiet)
    }
}

async function executeCliAsync(options: Options) {
    let args = options.args.filter(arg => !['-q', '--quiet'].includes(arg))
    const json = args.includes('--json') || args.includes('-j')
    const compact = args.includes('--compact')
    args = args.filter(arg => !['-j', '--json', '--compact'].includes(arg))
    if (['--help', '-h'].includes(args[0] ?? '')) args[0] = 'help'
    const flag = args.findIndex(arg => arg === '--save' || arg === '-s')
    let name = 'Cli'
    if (flag !== -1) {
        const value = args[flag + 1]
        if (!value?.trim()) throw Error('缺少存档名')
        name = value
        args.splice(flag, 2)
    }
    const modFlag = args.findIndex(arg => arg === '-m' || arg === '--mods')
    let content: ReturnType<typeof openMods> | undefined
    if (modFlag >= 0) {
        const path = args[modFlag + 1]
        if (!path) throw Error('缺少 Mod 路径')
        args.splice(modFlag, 2)
        content = (await import('./ModLoader.ts')).openMods(path)
    }
    args = normalizeArgs(args)
    if (args[0] === 'shell') args = []
    const {load, save} = content ?? options
    const script = ['script', 'scr'].includes(args[0] ?? '')
    let pending: unknown
    // 脚本中的命令共用内存快照, 全部执行及清理成功后再持久化.
    const bootstrap = GameBootstrap.inst()
    let output: string | undefined
    try {
        bootstrap.start(content)
        SaveManager.inst().open(
            {
                load,
                save: script
                    ? value => {
                          pending = value
                      }
                    : save,
                now: () => Math.floor(Date.now() / 1000)
            },
            name
        )
        content?.publishRegistry()
        if (args[0] === 'mod' && args[1] === 'order') {
            if (!content) throw Error('请用 -m 指定 Mod 根目录')
            const result = ModManager.inst().setOrder({Ids: args.slice(2)}, content.saveOrder)
            if (!result.success) throw Object.assign(Error(result.message), {errorCode: ErrorCode[result.errorCode]})
            console.log(json ? JSON.stringify(ModManager.inst().getAll()) : '已保存 Mod 顺序, 下次启动生效')
            return
        }
        if (args[0] === 'mod' && args[1] === 'list' && json) {
            console.log(JSON.stringify(ModManager.inst().getAll()))
            return
        }
        if (args[0] === 'combat' && args[1] === 'verify') {
            const report = new MechanismTestCommand(content?.tables).run(args[2])
            console.log(
                json
                    ? JSON.stringify(report)
                    : report.results.map(row => (row.passed ? '[PASS] ' : '[FAIL] ') + row.name).join('\n') +
                          '\n测试报告 ' +
                          report.path
            )
            if (!report.passed) throw Error('机制验证失败')
            return
        }
        if (args[0] === 'report' && args[1] === 'parse') {
            if (!args[2] || args.length > 4) throw Error('用法: report parse <文件> [readable|full]')
            console.log(parseCombatReport(args[2], args[3], content?.tables))
            return
        }
        if (args[0] === 'combat' || args[0] === 'battle') {
            if (json || compact) args.push(compact ? '--compact' : '--json')
            console.log(combatCommand(args, content?.tables))
            return
        }
        if (script && !getGameOverview()) {
            const created = SaveManager.inst().create({name, seed: Date.now() | 0})
            if (!created.success) throw Error(created.message)
        }
        output = await runCommandsAsync(
            args,
            options.ask,

            content,
            json && !script,
            compact && !script,
            script && json
        )
    } finally {
        bootstrap.shutdown()
    }
    if (pending !== undefined) save(pending)
    if (output) console.log(output)
}

async function runCommandsAsync(
    args: string[],
    ask: Options['ask'],

    content?: ReturnType<typeof openMods>,
    json = false,
    compact = false,
    scriptJson = false
) {
    const tables = content?.tables
    const catalog = createCatalog(tables?.UnitTemplate, tables?.SkillTemplate, tables?.StarterUnitTemplate)
    const mods = content?.mods ?? [vanilla]
    function reject(message: string, errorCode: FailureCode = ErrorCode.InvalidArgument) {
        if (args.length) throw Object.assign(Error(message), {errorCode: ErrorCode[errorCode]})
        return message
    }
    function execute(input: string) {
        const parts = normalizeArgs(input.split(' '))
        const command = parts.join(' ')
        if (parts[0] === 'help' && parts[1]) return commandHelp(parts[1])
        if (parts[0] === 'report' && parts[1] === 'parse' && parts[2])
            return parseCombatReport(parts[2], parts[3], tables)
        if (
            parts[0] === 'catalog' &&
            parts.length === 2 &&
            (json || !['dungeon', 'gift', 'recharge'].includes(parts[1]!))
        ) {
            const result = catalogCommand(parts[1]!, tables)
            if (result) return result
        }
        if (['h', 'help'].includes(command)) return HELP
        if (['starter list', 'sta ls', 'catalog list'].includes(command)) {
            const rows = command === 'catalog list' ? catalog.units : catalog.starters
            return rows.map(unit => `${unit.id}  ${unit.star}★  ${unit.name}  ${unit.role}`).join('\n')
        }
        if (/^(combat|battle|cbt)\b/.test(command)) {
            try {
                return combatCommand(command.replace(/^cbt /, 'combat ').split(' '), tables)
            } catch (cause) {
                return reject(cause instanceof Error ? cause.message : '战斗失败')
            }
        }
        const lookup = /^mod lookup (\w+) (\S+)$/.exec(command)
        if (lookup) {
            const key = (lookup[1] + ':' + lookup[2]).toLowerCase()
            const table =
                content &&
                (Object.keys(content.tables) as (keyof typeof content.tables)[]).find(
                    name => name.toLowerCase() === lookup[1]!.toLowerCase()
                )
            const id = table && TemplateManager.inst().getByKey(templateTypes[table], lookup[2]!)?.Id
            if (!id) return reject('未找到内容, 请检查 -m 路径及带命名空间的 Key')
            return key + '  ' + id
        }
        if (['mod', 'mod list', 'mod ls'].includes(command))
            return mods.map(mod => mod.id + '  ' + mod.name + '  ' + mod.version).join('\n')
        if (['save list', 'sv ls'].includes(command))
            return (
                SaveManager.inst()
                    .list()
                    .map(slot => slot.name + '  seed=' + slot.seed)
                    .join('\n') || '暂无存档'
            )
        if (['save write', 'sv wr'].includes(command)) {
            const result = SaveManager.inst().writeCurrent()
            return result.success ? '已保存 ' + result.data : reject(result.message, result.errorCode)
        }
        const transfer = /^(?:save|sv) (import|export|delete|del) (.+)$/.exec(command)
        if (transfer) {
            const path = transfer[2]!
            if (transfer[1] === 'export') {
                if (['script', 'scr'].includes(args[0] ?? '')) return reject('脚本事务内无法导出外部文件')
                const result = SaveManager.inst().exportSave()
                if (!result.success) return reject(result.message, result.errorCode)
                writeFileSync(path, result.data, {flag: 'wx'})
                return '已导出 ' + path
            }
            const importing = transfer[1] === 'import'
            const result = importing
                ? SaveManager.inst().importSave({json: readFileSync(path, 'utf8')})
                : SaveManager.inst().delete({name: path})
            return result.success
                ? (importing ? '已导入 ' : '已删除 ') + result.data
                : reject(result.message, result.errorCode)
        }
        const create = /^(?:save create|sv new) (\S+)(?: (-?\d+))?$/.exec(command)
        if (create) {
            const seed = create[2] === undefined ? Date.now() | 0 : Number(create[2])
            const result = SaveManager.inst().create({name: create[1]!, seed})
            return result.success
                ? '已创建 ' + result.data + '  seed=' + seed
                : reject(result.message, result.errorCode)
        }
        const load = /^(?:save load|sv ld) (\S+)$/.exec(command)
        if (load) {
            const result = SaveManager.inst().load({name: load[1]!})
            return result.success ? '已加载 ' + result.data : reject(result.message, result.errorCode)
        }
        const select = /^(?:starter select|sta sel) (\d+)$/.exec(command)
        if (select) {
            const result = PlayerManager.inst().selectStarterUnit({templateId: Number(select[1])})
            return result.success
                ? '已领取开局角色和奖励，实例 ID ' + result.data
                : reject(result.message, result.errorCode)
        }
        const gm = /^gm (?:execute|exe) (.+)$/.exec(command)
        if (gm || ['gm list', 'gm ls'].includes(command)) {
            const result = GmManager.inst().execute({commandLine: gm?.[1] ?? 'help'}, tables ?? dungeonTables)
            if (!result.success) return reject(result.message, result.errorCode)
            if (json && gm) return JSON.stringify(result.data)
            if (Array.isArray(result.data.Data) && (!gm || /^(help|h)$/.test(gm[1]!))) {
                return GmManager.inst()
                    .getCommands()
                    .map(row => row.usage + '  ' + row.description)
                    .join('\n')
            }
            return typeof result.data.Data === 'string' ? result.data.Data : JSON.stringify(result.data.Data)
        }
        const dungeon = dungeonCommand(
            command,

            reject,
            tables,
            tables,
            compact ? 'compact' : json ? 'json' : 'text'
        )
        if (dungeon !== undefined) return dungeon
        const shop = command === 'player overview' ? undefined : shopCommand(command, reject, tables, json)
        if (shop !== undefined) return shop
        const roster = rosterCommand(command, reject, json)
        if (roster !== undefined) return roster
        const equipment = equipmentCommand(command, reject)
        if (equipment !== undefined) return equipment
        const current = getGameOverview()
        if (['save show', 'sv sh', 'unit', 'inventory list', 'inv ls'].includes(command)) {
            if (!current) return reject('尚未加载存档，请用 save create Cli 或 save load <名称>')
            if (command.startsWith('u'))
                return current.units.map(u => u.id + '  ' + u.name + '  Lv.' + u.level).join('\n') || '暂无角色'
            if (command.startsWith('inv'))
                return current.items.map(i => i.id + '  ' + i.name + ' × ' + i.count).join('\n') || '背包为空'
            return [
                current.name,
                'seed=' + current.seed,
                '第' + current.day + '天',
                '体力 ' + current.stamina,
                '阵容 ' + current.formations,
                current.selected ? '已选角' : '待选角'
            ].join('  ')
        }
        if (['player overview', 'player show'].includes(command)) {
            if (!current) return reject('请先创建或加载存档')
            return [
                current.name,
                '角色 ' + current.unitCount,
                '战力 ' + current.power,
                '头像 ' + current.avatarUnitTemplateId
            ].join('  ')
        }
        const match = /^catalog show (\d+)$/.exec(command)
        if (!match) return undefined
        const unit = catalog.units.find(entry => entry.id === Number(match[1]))
        if (!unit) return undefined
        return [
            `${unit.name}  ${unit.star}★  ${unit.role}`,
            `生命 ${unit.hp}  攻击 ${unit.attack}  魔法 ${unit.magic}`,
            ...unit.skills.map(skill => `${skill.name}  ${skill.desc}`)
        ].join('\n')
    }

    if (['script', 'scr'].includes(args[0] ?? '')) {
        const values = args.filter(arg => arg !== '-j' && arg !== '--json')
        if (values.length !== 3 || values[1] !== 'run') throw Error('用法: script run <文件>')
        const result = runScript(values[2]!, execute)
        return scriptJson ? JSON.stringify(result) : [...result.Output, '脚本执行完成 ' + result.Script].join('\n')
    }
    if (args.length) {
        const start = json ? (SaveManager.inst().getSnapshot()?.NextInstanceId ?? 0) : 0
        const output = execute(args.join(' '))
        if (!output) throw Error('命令或单位编号无效\n' + HELP)
        if (json && !output.startsWith('{') && !output.startsWith('[')) {
            const data = commandResponse(args, start, tables)
            console.log(JSON.stringify(data, null, 2))
        } else console.log(output)
        return
    }
    console.log(HELP)
    while (true) {
        const command = (await ask('小猫猫传奇')).trim().replace(/\s+/g, ' ')
        if (['0', 'exit', 'quit', 'q'].includes(command)) return
        try {
            console.log(execute(command) ?? '命令或单位编号无效, 输入 help 查看用法')
        } catch (error) {
            console.error(error instanceof Error ? error.message : String(error))
        }
    }
}

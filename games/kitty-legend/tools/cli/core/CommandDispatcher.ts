import {SaveManager} from '../../../gameplay/save/SaveManager.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {ErrorCode} from '../../../gameplay/defines/ErrorCode.ts'
import {commandResponse} from './CommandOutput.ts'
import {MechanismTestCommand} from '../command/MechanismTestCommand.ts'
import {dungeonCommand} from '../command/DungeonCommand.ts'
import {shopCommand} from '../command/ShopCommand.ts'
import {rosterCommand} from '../command/RosterCommand.ts'
import {equipmentCommand} from '../command/EquipmentCommand.ts'
import type {openModsAsync} from '../mod/ModLoader.ts'
import {runScript} from './ScriptRunner.ts'
import {commandHelp, HELP} from './CommandRegistry.ts'
import {normalizeArgs} from './CommandParser.ts'
import {saveCommand} from '../command/SaveCommand.ts'
import {gmCommand} from '../command/GmCommand.ts'
import {modCommand, runModOptions} from '../command/ModCommand.ts'
import {playerCommand} from '../command/PlayerCommand.ts'
import {catalogCommand, describeCatalog} from '../command/CatalogCommand.ts'
import {combatCommand} from '../command/CombatCommand.ts'
import {parseCombatReport} from '../command/ReportCommand.ts'

/**
 * 按执行模式返回提示或抛出业务错误.
 */
export type RejectCommand = (message: string, errorCode?: ErrorCode) => string

/**
 * 分发单条命令, 脚本和交互输入.
 */
export async function runCommandsAsync(
    args: string[],
    ask: (prompt: string) => Promise<string>,
    content: Awaited<ReturnType<typeof openModsAsync>> | undefined,
    options: {json: boolean; compact: boolean}
) {
    const isScript = args[0] === 'script' || args[0] === 'scr'
    const json = options.json && !isScript
    const compact = options.compact && !isScript
    const tables = TemplateManager.inst().tables

    if (runModOptions(args, json, content)) return
    if (args[0] === 'combat' && args[1] === 'verify') {
        const report = new MechanismTestCommand(tables).run(args[2])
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
        console.log(parseCombatReport(args[2], args[3], tables))
        return
    }
    if (args[0] === 'combat' || args[0] === 'battle') {
        if (json || compact) args.push(compact ? '--compact' : '--json')
        console.log(combatCommand(args, tables))
        return
    }

    function reject(message: string, errorCode: ErrorCode = ErrorCode.InvalidArgument) {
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
        if (parts[0] === 'catalog' || (parts[0] === 'starter' && parts[1] === 'list')) {
            const description = describeCatalog(command, tables)
            if (description !== undefined) return description
        }
        if (/^(combat|battle|cbt)\b/.test(command)) {
            try {
                return combatCommand(command.replace(/^cbt /, 'combat ').split(' '), tables)
            } catch (cause) {
                return reject(cause instanceof Error ? cause.message : '战斗失败')
            }
        }
        if (parts[0] === 'mod') return modCommand(command, reject, content)
        if (parts[0] === 'gm') return gmCommand(command, reject, json)
        if (parts[0] === 'save' && parts[1] !== 'show') return saveCommand(command, reject, isScript)
        const format = compact ? 'compact' : json ? 'json' : 'text'
        const dungeon = dungeonCommand(command, reject, tables, tables, format)
        if (dungeon !== undefined) return dungeon
        const shop = command === 'player overview' ? undefined : shopCommand(command, reject, tables, json)
        if (shop !== undefined) return shop
        const roster = rosterCommand(command, reject, json)
        if (roster !== undefined) return roster
        const equipment = equipmentCommand(command, reject)
        if (equipment !== undefined) return equipment
        return playerCommand(command, reject)
    }

    if (isScript) {
        if (args.length !== 3 || args[1] !== 'run') throw Error('用法: script run <文件>')
        const result = runScript(args[2]!, execute)
        return options.json ? JSON.stringify(result) : [...result.Output, '脚本执行完成 ' + result.Script].join('\n')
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

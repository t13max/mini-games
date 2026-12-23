import {PlayerManager} from '../gameplay/player/PlayerManager.ts'
import {UnitManager} from '../gameplay/unit/UnitManager.ts'
import {
    write,
    CombatReportTextDetail,
    type CombatResult,
    type CombatReport
} from '../gameplay/combat/report/CombatReportTextWriter.ts'
import {join, basename} from 'node:path'
import {mkdirSync, writeFileSync, existsSync, readFileSync} from 'node:fs'
import * as PathUtils from './PathUtils.ts'
import {battles} from '../tools/battles/index.ts'
import {CombatManager} from '../gameplay/combat/CombatManager.ts'
import {describeEquipment, prepareTraining, type CombatTables} from '../gameplay/combat/CombatScenario.ts'

/**
 * 运行独立战斗. 文本和 JSON 共用同一份结构化战报, 不修改进度或发放奖励.
 */
export function combatCommand(args: string[], tables?: CombatTables) {
    const teamMode = args[1] === 'team'
    const saved = args[1] === 'saved'
    const [name = 'duel', detail, ...extra] = args.slice(
        teamMode ? 3 : args[0] === 'combat' && (args[1] === 'run' || saved) ? 2 : 1
    )
    if (extra.length || (detail && !['full', 'readable', '--json', '--compact'].includes(detail)))
        throw Error(
            '用法: combat run <duel, pair, melee, ranged, marks, ult, storm, clash, ambush, revive, vow, power2, formation2, armory, thorns, aegis, choir, parade, chain, balance, seeds, healing, army, debug, towerDefense, battleRoyale, survival 或 JSON 文件> [full|--json]'
        )
    const loadout = teamMode
        ? UnitManager.inst().getTeamLoadout({type: Number(args[2]), teamIndex: Number(name)})
        : saved && UnitManager.inst().getLoadout({unitId: Number(name)})
    if (teamMode && !loadout) throw Error('队伍为空或阵容不存在, 用法: combat team <玩法> <队号>')
    if (saved && !loadout) throw Error('存档角色不存在')
    const training = loadout ? prepareTraining(loadout, tables) : undefined
    if (training) tables = training.tables
    const request =
        training?.request ??
        (Object.hasOwn(battles, name)
            ? battles[name as keyof typeof battles]
            : JSON.parse(readFileSync(name, 'utf8').replace(/^\uFEFF/, '')))
    const result = CombatManager.inst().runScenarioToEnd(request, tables)
    if (detail === '--compact')
        return JSON.stringify(compactReport(result, PlayerManager.inst().getGameOverview()?.name), null, 2)
    if (detail === '--json') return JSON.stringify(result, null, 2)

    return write(
        result.Report,
        detail === 'full' ? CombatReportTextDetail.Full : CombatReportTextDetail.Readable,
        tables,
        result,
        describeEquipment(request, tables)
    )
}

/**
 * JSON 摘要与完整战报分开保存, 保留命令行可复用的报告路径.
 */
export function compactReport(result: CombatResult, name = 'Cli') {
    const directory = join(
        PathUtils.projectRootPath(),
        'outputs',
        'cli-reports',
        name.replace(/[^a-zA-Z0-9_\u4e00-\u9fff-]/g, '_') || 'Cli'
    )
    mkdirSync(directory, {recursive: true})
    const path = join(directory, result.CombatId + '-' + result.Seed + '-' + crypto.randomUUID() + '.json')
    writeFileSync(path, JSON.stringify(result, null, 2), {flag: 'wx'})
    const {Report, WinnerFactionIds, ...summary} = result
    return {...summary, ReportPath: path}
}

/**
 * 支持完整结果和只含 Report 内容的旧文件.
 */
export function parseCombatReport(path: string, detail = 'readable', tables?: CombatTables) {
    if (!['readable', 'full'].includes(detail)) throw Error('战报模式必须是 readable 或 full')
    const dir = join(PathUtils.projectRootPath(), 'tools', 'battles', 'reports')
    const file = [path, join(dir, basename(path)), join(dir, basename(path) + '.json')].find(candidate =>
        existsSync(candidate)
    )
    if (!file) throw Error('战报 JSON 文件不存在: ' + path)
    const value: CombatResult | CombatReport = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    if (!value || typeof value !== 'object') throw Error('战报内容无效')
    const result = 'Report' in value ? value : undefined
    const report = 'Report' in value ? value.Report : value
    if (!Array.isArray(report?.Entries) || !Array.isArray(report.Units)) throw Error('战报内容无效')
    return write(
        report,
        detail === 'full' ? CombatReportTextDetail.Full : CombatReportTextDetail.Readable,
        tables,
        result
    )
}

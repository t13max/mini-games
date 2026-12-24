import {PlayerManager} from '../../../gameplay/player/PlayerManager.ts'
import {UnitManager} from '../../../gameplay/unit/UnitManager.ts'
import {write} from '../../../gameplay/combat/report/CombatReportTextWriter.ts'
import {readFileSync} from 'node:fs'
import {compactReport, parseReportDetail} from './ReportCommand.ts'
import {battles} from '../../../assets/battles/index.ts'
import {CombatManager} from '../../../gameplay/combat/CombatManager.ts'
import {
    describeEquipment,
    prepareTraining,
    type CombatTables
} from '../../../gameplay/combat/scenario/CombatScenario.ts'

/**
 * 运行独立战斗. 文本和 JSON 共用同一份结构化战报, 不修改进度或发放奖励.
 */
export function combatCommand(args: string[], tables?: CombatTables) {
    const teamMode = args[1] === 'team'
    const saved = args[1] === 'saved'
    const [name = 'duel', detail, ...extra] = args.slice(
        teamMode ? 3 : args[0] === 'combat' && (args[1] === 'run' || saved) ? 2 : 1
    )
    const mode = parseReportDetail(detail || undefined)
    if (extra.length || (mode === undefined && detail !== '--json' && detail !== '--compact'))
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
    const result = CombatManager.inst().runToEnd(request, tables)
    if (detail === '--compact')
        return JSON.stringify(compactReport(result, PlayerManager.inst().getGameOverview()?.name), null, 2)
    if (detail === '--json') return JSON.stringify(result, null, 2)

    return write(
        result.Report,
        mode,
        tables,
        result,
        describeEquipment(request, tables)
            .filter(row => row.hasLoadout)
            .map(row => row.label)
    )
}

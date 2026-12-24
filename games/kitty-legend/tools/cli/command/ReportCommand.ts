import {CombatReportTextDetail} from '../../../gameplay/combat/report/CombatReportTextDetail.ts'
import {write, type CombatResult, type CombatReport} from '../../../gameplay/combat/report/CombatReportTextWriter.ts'
import {join, basename} from 'node:path'
import {mkdirSync, writeFileSync, existsSync, readFileSync} from 'node:fs'
import * as PathUtils from '../utils/PathUtils.ts'
import type {CombatTables} from '../../../gameplay/combat/scenario/CombatScenario.ts'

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
 * 将命令行战报参数转换为战报详细程度.
 */
export function parseReportDetail(detail = 'readable') {
    if (detail === 'readable') return CombatReportTextDetail.Readable
    if (detail === 'full') return CombatReportTextDetail.Full
    return undefined
}

/**
 * 支持完整结果和只含 Report 内容的旧文件.
 */
export function parseCombatReport(path: string, detail?: string, tables?: CombatTables) {
    const mode = parseReportDetail(detail)
    if (mode === undefined) throw Error('战报模式必须是 readable 或 full')
    const dir = join(PathUtils.projectRootPath(), 'tools', 'verification', 'battles', 'reports')
    const file = [path, join(dir, basename(path)), join(dir, basename(path) + '.json')].find(candidate =>
        existsSync(candidate)
    )
    if (!file) throw Error('战报 JSON 文件不存在: ' + path)
    const value: CombatResult | CombatReport = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    if (!value || typeof value !== 'object') throw Error('战报内容无效')
    const result = 'Report' in value ? value : undefined
    const report = 'Report' in value ? value.Report : value
    if (!Array.isArray(report?.Entries) || !Array.isArray(report.Units)) throw Error('战报内容无效')
    return write(report, mode, tables, result)
}

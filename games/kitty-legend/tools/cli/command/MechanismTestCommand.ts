import {CombatReportTextDetail} from '../../../gameplay/combat/report/CombatReportTextDetail.ts'
import {getVanillaTables} from '../../../gameplay/template/TemplateManager.ts'
import {basename, join} from 'node:path'
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import * as PathUtils from '../utils/PathUtils.ts'
import {type CombatTables} from '../../../gameplay/combat/scenario/CombatScenario.ts'
import {runCombat, type SetupBuff} from '../../../gameplay/combat/scenario/CombatFactory.ts'
import {CombatReportEventType} from '../../../gameplay/combat/report/CombatReportEventType.ts'
import {write, type CombatReport} from '../../../gameplay/combat/report/CombatReportTextWriter.ts'
import {DamageSource, DamageType} from '../../../gameplay/combat/damage/Enums.ts'
import {AttrKey} from '../../../gameplay/combat/unit/attr/AttrKey.ts'
import buffs from '../../verification/battles/unity/fixtures/tables/BuffTemplate.json'
import effects from '../../verification/battles/unity/fixtures/tables/BuffEffectTemplate.json'
import impacts from '../../verification/battles/unity/fixtures/tables/ImpactTemplate.json'

interface MechanismBattleCase {
    Description: string

    Scenario: {Seed: number; Units: unknown[]}

    SetupBuffs?: SetupBuff[]

    Expectations: MechanismExpectation[]
}

interface MechanismExpectation {
    Name: string

    EventType: string

    SourceUnitIndex?: number

    TargetUnitIndex?: number

    SkillId?: number

    ImpactId?: number

    BuffId?: number

    DamageType?: string

    DamageSource?: string

    AttributeKey?: string

    MinValue?: number

    MaxValue?: number

    ValueChange?: string

    MinCount?: number

    MaxCount?: number

    MinDistinctTargets?: number
}

function enumValue(values: Record<string, string | number>, name?: string) {
    if (!name) return
    const value = Object.entries(values).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1]
    if (typeof value !== 'number') throw Error('未知枚举 ' + name)
    return value
}

/**
 * 原版机制战斗用例. 只给本次战斗装配测试配置, 不修改原版和 Mod 的表.
 */
export class MechanismTestCommand {
    private readonly tables: CombatTables

    constructor(tables: CombatTables = getVanillaTables()) {
        this.tables = {
            ...tables,
            BuffTemplate: [...tables.BuffTemplate, ...buffs],
            BuffEffectTemplate: [...tables.BuffEffectTemplate, ...effects],
            ImpactTemplate: [...tables.ImpactTemplate, ...impacts]
        }
    }

    /**
     * 同一种子运行两次, 验证战报完全一致并按事件匹配断言.
     */
    runCase(testCase: MechanismBattleCase) {
        const run = () =>
            runCombat(testCase.Scenario, this.tables, undefined, undefined, undefined, testCase.SetupBuffs)
        const result = run()
        const deterministic = JSON.stringify(result) === JSON.stringify(run())
        const expectations = testCase.Expectations.map(item => this.evaluate(item, result.Report))
        return {result, deterministic, expectations, passed: deterministic && expectations.every(item => item.passed)}
    }

    private evaluate(req: MechanismExpectation, report: CombatReport) {
        const units = [...report.Units].sort((a, b) => a.UnitId - b.UnitId)
        const unitId = (index?: number) => {
            if (index == null) return
            const unit = units[index]
            if (!unit) throw Error('单位序号无效 ' + index)
            return unit.UnitId
        }
        const event = enumValue(CombatReportEventType, req.EventType)
        const source = unitId(req.SourceUnitIndex),
            target = unitId(req.TargetUnitIndex)
        const damage = enumValue(DamageType, req.DamageType),
            origin = enumValue(DamageSource, req.DamageSource)
        const attr = enumValue(AttrKey, req.AttributeKey)
        const change = req.ValueChange?.toLowerCase()
        const matches = report.Entries.filter(
            entry =>
                entry.EventType === event &&
                (source === undefined || entry.SourceUnitId === source) &&
                (target === undefined || entry.TargetUnitId === target) &&
                (req.SkillId == null || entry.SkillId === req.SkillId) &&
                (req.ImpactId == null || entry.ImpactId === req.ImpactId) &&
                (req.BuffId == null || entry.BuffId === req.BuffId) &&
                (damage === undefined || entry.DamageType === damage) &&
                (origin === undefined || entry.DamageSource === origin) &&
                (attr === undefined || entry.AttributeKey === attr) &&
                (req.MinValue == null || entry.Value >= Math.fround(req.MinValue)) &&
                (req.MaxValue == null || entry.Value <= Math.fround(req.MaxValue)) &&
                (change !== 'increase' || entry.NewValue > entry.OldValue) &&
                (change !== 'decrease' || entry.NewValue < entry.OldValue)
        )
        const count = matches.length
        const distinctTargetCount = new Set(matches.map(row => row.TargetUnitId)).size
        const passed =
            count >= (req.MinCount ?? 1) &&
            count <= (req.MaxCount ?? Infinity) &&
            distinctTargetCount >= (req.MinDistinctTargets ?? 0)
        return {name: req.Name, passed, count, distinctTargetCount, firstMatch: matches[0]}
    }

    /**
     * 运行指定机制用例并写出报告.
     */
    run(value = 'all', directory = join(PathUtils.projectRootPath(), 'tools', 'verification', 'battles', 'reports')) {
        const cases = join(PathUtils.projectRootPath(), 'tools', 'verification', 'battles', 'unity', 'mechanisms')
        const files =
            value === 'all'
                ? readdirSync(cases)
                      .filter(file => file.endsWith('.json'))
                      .sort()
                      .map(file => join(cases, file))
                : [existsSync(value) ? value : join(cases, basename(value).replace(/\.json$/, '') + '.json')]
        mkdirSync(directory, {recursive: true})
        const lines = ['# 战斗机制测试报告', '']
        const results = []
        for (const path of files) {
            const name = basename(path, '.json')
            try {
                const data: MechanismBattleCase = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))
                const {result, passed, deterministic, expectations} = this.runCase(data)
                writeFileSync(join(directory, name + '.result.json'), JSON.stringify(result, null, 2))
                writeFileSync(
                    join(directory, name + '.report.txt'),
                    write(result.Report, CombatReportTextDetail.Full, this.tables, result)
                )
                results.push({name, passed, deterministic, expectations})
                lines.push(
                    '## ' + (passed ? 'PASS' : 'FAIL') + ' ' + name,
                    '',
                    data.Description,
                    '',
                    '种子 ' + result.Seed + ' · 确定性 ' + deterministic,
                    '',
                    '| 断言 | 结果 | 匹配数 | 不同目标数 | 首次证据 |',
                    '|---|---|---:|---:|---|'
                )
                for (const check of expectations) {
                    const first = check.firstMatch
                    const evidence = first
                        ? 'Tick=' +
                          first.Tick +
                          ', Source=' +
                          first.SourceUnitId +
                          ', Target=' +
                          first.TargetUnitId +
                          ', Skill=' +
                          first.SkillId +
                          ', Impact=' +
                          first.ImpactId +
                          ', Buff=' +
                          first.BuffId +
                          ', Value=' +
                          first.Value
                        : '无'
                    lines.push(
                        [
                            check.name,
                            check.passed ? '通过' : '失败',
                            check.count,
                            check.distinctTargetCount,
                            evidence
                        ].join(' | ')
                    )
                }
                lines.push('')
            } catch (error) {
                results.push({name, passed: false, error: String(error)})
                lines.push('## FAIL ' + name, '', String(error), '')
            }
        }
        const path = join(directory, 'mechanism-test-report.md')
        writeFileSync(path, lines.join('\n'))
        return {path, results, passed: results.length > 0 && results.every(row => row.passed)}
    }
}

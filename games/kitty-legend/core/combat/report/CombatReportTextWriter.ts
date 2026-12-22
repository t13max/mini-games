import {catalogTables} from '../../template/CatalogTables.ts'
import {CombatReportEventType} from './CombatReportEventType.ts'
import {TipsType} from '../tips/TipsType.ts'
import {SkillState} from '../unit/skill/SkillState.ts'
import {SkillType} from '../unit/skill/SkillType.ts'
import type {runCombat} from '../CombatFactory.ts'
import type {CombatTables} from '../CombatScenario.ts'

/**
 * 单场战斗结果.
 */
export type CombatResult = ReturnType<typeof runCombat>
/**
 * 完整战报.
 */
export type CombatReport = CombatResult['Report']

/**
 * 战报文本输出详情.
 */
export enum CombatReportTextDetail {
    /**
     * 可读摘要.
     */
    Readable = 'readable',

    /**
     * 完整明细.
     */
    Full = 'full'
}

/**
 * 将已经结算的结构化战报转换为可读文本. 解析旧战报不会重跑战斗.
 */
export class CombatReportTextWriter {
    /**
     * 按指定详细程度输出战报文本.
     */
    static write(
        report: CombatReport,
        detail: CombatReportTextDetail = CombatReportTextDetail.Readable,
        tables?: CombatTables,
        summary?: CombatResult,
        equipment: readonly string[] = []
    ) {
        const passives = new Map(
            (tables?.SkillTemplate ?? catalogTables.SkillTemplate)
                .filter(s => s.Type === SkillType.Passive)
                .map(s => [s.Id, s.Name])
        )
        const ultimates = new Map(
            (tables?.SkillTemplate ?? catalogTables.SkillTemplate)
                .filter(s => s.Type === SkillType.Ultimate)
                .map(s => [s.Id, s.Name])
        )
        const labels = new Map(
            report.Units.map(u => [u.UnitId, report.Units.length > 2 ? u.Name + '#' + u.UnitId : u.Name])
        )
        const team = (id: number) =>
            report.Units.filter(u => u.FactionId === id && !u.IsSummon)
                .map(u => labels.get(u.UnitId))
                .join(' + ')
        const factions = [...new Set(report.Units.map(u => u.FactionId))].sort((a, b) => a - b)
        const lines = [factions.map(team).join('  VS  ') + '  Seed=' + report.Seed]
        lines.push(...equipment)
        for (const entry of report.Entries) {
            const source = labels.get(entry.SourceUnitId)
            const target = labels.get(entry.TargetUnitId)
            const at = '[' + entry.Tick + ' / ' + entry.Time.toFixed(3) + 's] '
            if (entry.EventType === CombatReportEventType.SkillCast && ultimates.has(entry.SkillId))
                lines.push(at + source + '  施放 ' + ultimates.get(entry.SkillId))
            else if (entry.EventType === CombatReportEventType.SkillReleased && passives.has(entry.SkillId))
                lines.push(at + source + '  被动 ' + passives.get(entry.SkillId))
            else if (entry.EventType === CombatReportEventType.Damage && entry.Missed)
                lines.push(at + target + '  闪避')
            else if (entry.EventType === CombatReportEventType.WaveStarted) lines.push(at + '第 ' + entry.Value + ' 波')
            else if (entry.EventType === CombatReportEventType.UnitSpawned)
                lines.push(
                    at +
                        target +
                        (report.Units.find(u => u.UnitId === entry.TargetUnitId)?.IsSummon
                            ? '  召唤入场'
                            : '  怪物入场')
                )
            else if (entry.EventType === CombatReportEventType.UnitDied && !entry.SourceUnitId)
                lines.push(at + target + '  召唤到期')
            else if (entry.EventType === CombatReportEventType.UnitRespawned) lines.push(at + target + '  复活')
            else if (entry.EventType === CombatReportEventType.SkillInterrupted)
                lines.push(at + source + (entry.SkillState === SkillState.Casting ? '  施法被打断' : '  后摇受到控制'))
            else if (entry.EventType === CombatReportEventType.Tips && entry.TipsType === TipsType.UnitForceDead)
                lines.push(at + target + '  被处决')
            else if (
                detail === 'full' &&
                entry.EventType === CombatReportEventType.Tips &&
                [TipsType.ShieldBreak, TipsType.ShieldBlock].includes(entry.TipsType)
            ) {
                lines.push(at + target + (entry.TipsType === TipsType.ShieldBreak ? '  破盾' : '  护盾格挡'))
            } else if (entry.EventType === CombatReportEventType.Damage) {
                const kind = entry.DamageSource === 4 ? '引爆伤害' : entry.DamageSource === 2 ? '分担伤害' : '伤害'
                lines.push(
                    at +
                        source +
                        ' → ' +
                        target +
                        '  ' +
                        (entry.Critical ? '暴击' : '') +
                        kind +
                        ' ' +
                        entry.Value.toFixed(2)
                )
            } else if (entry.EventType === CombatReportEventType.Heal)
                lines.push(at + source + ' → ' + target + '  治疗 ' + entry.Value.toFixed(2))
            else if (detail === 'full' && entry.BuffId)
                lines.push(
                    at +
                        source +
                        ' → ' +
                        target +
                        (entry.EventType === CombatReportEventType.BuffAdded ? '  添加状态 ' : '  移除状态 ') +
                        entry.BuffId +
                        ' ' +
                        entry.Message
                )
            else if (detail === 'full')
                lines.push(
                    at +
                        '事件 ' +
                        entry.EventType +
                        '  ' +
                        (source ?? '') +
                        '  ' +
                        (entry.Message ||
                            (entry.AttributeKey
                                ? '属性 ' + entry.AttributeKey + ' → ' + entry.NewValue.toFixed(2)
                                : '技能 ' + entry.SkillId))
                )
        }
        lines.push(
            [
                report.Timeout ? '超时' : report.PlayerWon ? '胜利' : '失败',
                (summary?.TickCount ?? report.Entries.at(-1)?.Tick ?? 0) + ' 帧',
                (summary?.Duration ?? report.Entries.at(-1)?.Time ?? 0).toFixed(3) + ' 秒',
                '击杀 ' + report.KillCount
            ].join('  ')
        )
        return lines.join('\n')
    }
}

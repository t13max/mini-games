import {TICK_RATE} from '../../../framework/tick/TickManager.ts'
import type {
    CombatReportUnitInfo,
    CombatReportResp,
    CombatReportEntryInfo,
    CombatReportPositionInfo
} from '../../contracts/CombatReportContracts.ts'
import type {CombatContext} from '../CombatContext.ts'
import {NavMode} from '../unit/NavMode.ts'
import {createUnitInfo} from '../event/CombatNotifications.ts'
import {CombatFinishReason, type CombatResultData} from '../rule/CombatRuleTypes.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'

type Frame = CombatReportPositionInfo
type Entry = CombatReportEntryInfo

/**
 * 结构化战报, 事件序号在同一 Tick 内仍保持实际触发顺序.
 */
export class CombatReport {
    private readonly units = new Map<number, CombatReportUnitInfo>()

    private readonly entries: Entry[] = []

    private readonly positions: Frame[] = []

    constructor(private readonly context: CombatContext) {}

    /**
     * 复活不覆盖初次入场信息.
     */
    registerUnit(unit: Fighter, isSummon = false) {
        if (!this.units.has(unit.id)) this.units.set(unit.id, createUnitInfo(unit, isSummon))
    }

    /**
     * 记录已经带有逻辑时间和序号的通知.
     */
    add(entry: Entry) {
        this.entries.push(entry)
    }

    /**
     * 记录存活单位的位置, 目标和动作状态.
     */
    addPosition(unit: Fighter) {
        if (unit.hp <= 0) return
        this.positions.push({
            Tick: this.context.tickCount,
            Time: this.context.currentTime,
            UnitId: unit.id,
            Position: {...unit.pos},
            TargetUnitId: unit.targetId,
            State: unit.state
        })
    }

    /**
     * 读取指定序号之后的事件.
     */
    eventsAfter(sequence: number) {
        return this.entries.slice(sequence)
    }

    /**
     * 生成当前战报. 实时查询使用未结算状态, 战斗结束时写入胜负结果.
     */
    toResp(result?: CombatResultData): CombatReportResp {
        return {
            CombatId: this.context.id,
            Seed: this.context.seed,
            DungeonId: this.context.dungeonId,
            ModeType: this.context.rules.modeType,
            ExecutionMode: NavMode.Direct,
            TickRate: TICK_RATE,
            PlayerWon: result?.PlayerWon ?? false,
            Timeout: result?.Timeout ?? false,
            FinishReason: result?.FinishReason ?? CombatFinishReason.None,
            WinnerFactionIds: result?.WinnerFactionIds ?? [],
            CurrentWave: result?.CurrentWave ?? 0,
            KillCount: result?.KillCount ?? 0,
            Units: [...this.units.values()],
            PositionFrames: this.positions.slice(),
            Entries: this.entries.slice()
        }
    }
}

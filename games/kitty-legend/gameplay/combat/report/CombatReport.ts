import {TICK_RATE} from '../../../framework/tick/TickManager.ts'
import type {
    CombatReportUnitInfo,
    CombatReportResp,
    CombatReportEntryInfo,
    CombatReportPositionInfo
} from '../../contracts/CombatReportContracts.ts'
import type {RunCombatResp} from '../../contracts/CombatContracts.ts'
import {NavMode} from '../unit/NavMode.ts'
import {CombatReportEventType} from './CombatReportEventType.ts'
import {CombatFinishReason, type CombatModeType, type CombatResultData} from '../rule/CombatRuleTypes.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'

const origin = {X: 0, Y: 0, Z: 0}
const empty = {
    Sequence: 0,
    Tick: 0,
    Time: 0,
    EventType: 0,
    ActionId: 0,
    SourceUnitId: 0,
    TargetUnitId: 0,
    SkillId: 0,
    ImpactId: 0,
    BuffId: 0,
    ProjectileId: 0,
    ProjectileTemplateId: 0,
    Position: origin,
    TargetPosition: origin,
    Duration: 0,
    Interval: 0,
    AnimationType: 0,
    AnimationVariant: 0,
    InterruptReason: 0,
    SkillState: 0,
    AttributeKey: 0,
    DamageType: 0,
    DamageSource: 0,
    DotType: 0,
    Critical: false,
    Missed: false,
    State: 0,
    TipsType: 0,
    Value: 0,
    OldValue: 0,
    NewValue: 0,
    Message: ''
}
type Frame = CombatReportPositionInfo
type Entry = CombatReportEntryInfo

/**
 * 结构化战报, 事件序号在同一 Tick 内仍保持实际触发顺序.
 */
export class CombatReport {
    private readonly units = new Map<number, CombatReportUnitInfo>()

    private readonly entries: Entry[] = []

    private readonly positions: Frame[] = []

    private tick = 0

    private elapsed = 0

    constructor(
        readonly seed: number,
        readonly dungeonId: number,
        readonly combatId: number,
        private readonly modeType: CombatModeType
    ) {}

    /**
     * 从开战到当前帧的累计时间, 单位为秒.
     */
    get time() {
        return this.elapsed
    }

    /**
     * 已记录的最后一条事件序号.
     */
    get sequence() {
        return this.entries.length
    }

    /**
     * 使用单精度逐帧累加, 与战斗逻辑共用时间轴.
     */
    advance(deltaTime: number) {
        this.elapsed = Math.fround(this.elapsed + deltaTime)
        return ++this.tick
    }

    /**
     * 复活会再次通知入场, 战报只保留该单位第一次入场的快照.
     */
    registerUnit(unit: Fighter, isSummon = false) {
        if (this.units.has(unit.id)) return
        this.units.set(unit.id, {
            UnitId: unit.id,
            UnitTemplateId: unit.template.Id,
            Name: unit.template.Name,
            FactionId: unit.faction,
            CampIndex: unit.campIndex,
            IsSummon: isSummon,
            ...this.initialState(unit)
        })
    }

    private initialState(unit: Fighter) {
        return {
            InitialPosition: {...unit.pos},
            InitialHp: unit.hp,
            InitialHpLimit: unit.maxHp,
            Model: unit.template.Model,
            LeftHandModel: unit.template.LeftHandModel,
            RightHandModel: unit.template.RightHandModel,
            CombatStyle: unit.template.CombatStyle,
            RigSize: unit.template.RigSize
        }
    }

    /**
     * 写入本帧事件. 序号在整场战斗中连续递增.
     */
    add(eventType: CombatReportEventType, data: Partial<Entry>) {
        this.entries.push({
            ...empty,
            ...data,
            EventType: eventType,
            Sequence: this.sequence + 1,
            Tick: this.tick,
            Time: this.time
        })
    }

    /**
     * 记录存活单位的位置, 目标和动作状态.
     */
    addPosition(unit: Fighter) {
        if (unit.hp <= 0) return
        this.positions.push({
            Tick: this.tick,
            Time: this.time,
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
            CombatId: this.combatId,
            Seed: this.seed,
            DungeonId: this.dungeonId,
            ModeType: this.modeType,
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

    /**
     * 将最终战报与结算摘要一起返回.
     */
    finish(result: CombatResultData): RunCombatResp {
        const {PlayerWon, Timeout, FinishReason, WinnerFactionIds, CurrentWave, KillCount} = result
        return {
            CombatId: this.combatId,
            Seed: this.seed,
            DungeonId: this.dungeonId,
            ModeType: this.modeType,
            PlayerWon,
            Timeout,
            FinishReason,
            WinnerFactionIds,
            CurrentWave,
            KillCount,
            TickCount: this.tick,
            Duration: this.time,
            Report: this.toResp(result)
        }
    }
}

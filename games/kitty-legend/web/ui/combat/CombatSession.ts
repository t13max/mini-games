import {TickManager, TICK_RATE} from '../../../framework/tick/TickManager.ts'
import type {CombatContext} from '../../../gameplay/combat/CombatContext.ts'
import {OnCombatEntryEvent, OnUnitAddedEvent} from '../../../gameplay/combat/event/Events.ts'
import {createUnitInfo} from '../../../gameplay/combat/event/CombatNotifications.ts'
import type {BattleInfo} from '../../../gameplay/contracts/DungeonContracts.ts'
import type {
    CombatReportEntryInfo,
    CombatReportUnitInfo,
    CombatReportPositionInfo
} from '../../../gameplay/contracts/CombatReportContracts.ts'

type Source = Pick<BattleInfo, 'tracks' | 'stacks'> & ({context: CombatContext} | Pick<BattleInfo, 'result'>)

/**
 * 实时窗口只缓存待消费通知与最近两帧. 回放从历史数据读取, 不启动逻辑.
 */
export class CombatSession {
    private readonly clock = new TickManager()

    private readonly pending: CombatReportEntryInfo[] = []

    private cursor = 0

    private readonly positions = new Map<number, CombatReportPositionInfo[]>()

    /**
     * 按首次入场顺序保存模型加载信息.
     */
    readonly units: CombatReportUnitInfo[] = []

    constructor(readonly source: Source) {
        if ('result' in source) {
            const {Units, PositionFrames} = source.result.Report
            this.units.push(...Units)
            for (const frame of PositionFrames) {
                const track = this.track(frame.UnitId)
                track.push(frame)
            }
            return
        }
        const {context} = source
        const bus = context.combatEventBus
        bus.register(OnCombatEntryEvent, ({entry}) => this.pending.push(entry))
        bus.register(OnUnitAddedEvent, ({unit, isSummon}) => {
            if (!this.units.some(row => row.UnitId === unit.id)) this.units.push(createUnitInfo(unit, isSummon))
        })
        try {
            context.prepare()
            this.capture(context)
            // 每个窗口有独立的暂停与倍速, 不重复推进全局服务.
            this.clock.register({
                tick: dt => {
                    if (context.stopped) return
                    context.tick(dt)
                    this.capture(context)
                }
            })
        } catch (error) {
            context.stop()
            throw error
        }
    }

    /**
     * 当前场景编号.
     */
    get dungeonId() {
        return 'context' in this.source ? this.source.context.dungeonId : this.source.result.DungeonId
    }

    /**
     * 实时结果仅在逻辑真正结束后可用.
     */
    get result() {
        return 'context' in this.source ? this.source.context.result : this.source.result
    }

    /**
     * 未结束时没有预定结束时间.
     */
    get end() {
        return this.result ? this.result.TickCount / this.rate : Infinity
    }

    /**
     * 历史战报沿用记录的帧率.
     */
    get rate() {
        return 'context' in this.source ? TICK_RATE : this.source.result.Report.TickRate
    }

    /**
     * 返回指定单位的插值轨迹.
     */
    track(id: number) {
        let track = this.positions.get(id)
        if (!track) this.positions.set(id, (track = []))
        return track
    }

    private capture(context: CombatContext) {
        for (const unit of context.units) {
            const track = this.track(unit.id)
            if (track.length === 2) track.shift()
            track.push({
                UnitId: unit.id,
                Tick: context.tickCount,
                Time: context.currentTime,
                Position: {...unit.pos},
                TargetUnitId: unit.targetId,
                State: unit.state
            })
        }
    }

    /**
     * 初始资源就绪后启动逻辑.
     */
    start() {
        if ('context' in this.source) this.source.context.start()
    }

    /**
     * 只在实时模式推进逻辑. 跳过在当前状态上继续执行.
     */
    advance(dt: number, skip = false) {
        if (!('context' in this.source)) return
        const {context} = this.source
        if (skip) {
            while (!context.stopped) this.clock.update(1 / TICK_RATE)
        } else this.clock.update(dt)
    }

    /**
     * 实时通知消费后立即清空, 回放使用独立游标.
     */
    drain(tick: number) {
        if ('context' in this.source) return this.pending.splice(0)
        const entries = this.source.result.Report.Entries
        const start = this.cursor
        while (this.cursor < entries.length && entries[this.cursor]!.Tick <= tick) this.cursor++
        return entries.slice(start, this.cursor)
    }

    /**
     * 离开窗口时停止本场并解除时钟绑定.
     */
    dispose() {
        this.clock.shutdown()
        if ('context' in this.source) this.source.context.stop()
    }
}

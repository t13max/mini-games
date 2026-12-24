import {TICK_RATE} from '../../framework/tick/TickManager.ts'
import type {RunCombatReq} from './CombatManager.ts'
import type {SaveData} from '../data/Datas.ts'
import {fail, ok} from '../defines/Result.ts'
import {SaveManager} from '../save/SaveManager.ts'
import type {SettlementInfo} from '../contracts/DungeonContracts.ts'
import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import type {Result} from '../defines/Result.ts'
import type {UnitData, DungeonEncounterData} from '../data/Datas.ts'
import type {DungeonTables} from '../dungeon/DungeonManager.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import {type CombatTables} from './scenario/CombatScenario.ts'
import {CombatManager} from './CombatManager.ts'
import type {BattleInfo, BattleSeriesResp, CombatSeriesResp} from '../contracts/DungeonContracts.ts'

/**
 * 连续战斗管理器. 未指定种子时仅为整组战斗抽取一次, 任一场失败即停止.
 */
export class CombatSeriesManager extends ServiceBase {
    /**
     * 按场次分配独立种子和出战队伍, 失败时停止.
     */
    plan(
        dungeonId: number,
        encounters: DungeonEncounterData[],
        teams: UnitData[][],
        seed: number,
        tables: DungeonTables,
        combat: CombatTables
    ): Result<CombatSeries> {
        if (!encounters.length || teams.length !== encounters.length) {
            return {success: false, errorCode: ErrorCode.InvalidArgument, message: '连续战斗的敌阵与队伍数量不一致'}
        }
        const save = DataManager.inst().save
        const dungeon = tables.DungeonTemplate.find(row => row.Id === dungeonId)
        if (!dungeon) return {success: false, errorCode: ErrorCode.TemplateNotFound, message: '副本配置不存在'}
        if (!seed) {
            const random = RandomUtils.forSave(save)
            seed = random.next(1, 0x7fffffff)
        }
        const requests = encounters.map((encounter, index) => ({
            DungeonId: dungeon.Id,
            AttackerUnitIds: teams[index]!.map(unit => unit.Id),
            MonsterIds: encounter.MonsterIds,
            EnemyLevelRate: encounter.EnemyLevelRate,
            Seed: CombatSeriesManager.createChildSeed(seed, index + 1)
        }))
        return ok(new CombatSeries(requests, tables, combat, save))
    }

    /**
     * 战斗跨越多个渲染帧, 只在准备期间临时切换到副本. 提交时拒绝覆盖其他窗口的新进度.
     */
    begin<T>(
        prepare: () => Result<CombatSeries>,
        settle: (
            series: BattleSeriesResp
        ) => Extract<Result<T>, {success: false}> | ({success: true; data: T} & SettlementInfo)
    ) {
        const data = DataManager.inst()
        const original = data.save
        const baseline = JSON.stringify(original)
        const draft = structuredClone(original)
        data.setCurrent(draft)
        try {
            const plan = prepare()
            if (!plan.success) return plan
            const series = plan.data
            let committed = false
            const complete = () =>
                SaveManager.inst().mutate<T, SettlementInfo>(() => {
                    if (committed || !series.finished || JSON.stringify(data.save) !== baseline)
                        return fail(ErrorCode.InvalidState, '挑战未结束或存档已变化, 请重新挑战')
                    committed = true
                    Object.assign(data.save, draft)
                    return settle(series.result)
                })
            return ok({series, complete})
        } finally {
            data.setCurrent(original)
        }
    }

    private static createChildSeed(seriesSeed: number, battleIndex: number) {
        let value = seriesSeed ^ Math.imul(battleIndex, 0x9e3779b9)
        value = Math.imul(value ^ (value >>> 16), 0x7feb352d)
        value = Math.imul(value ^ (value >>> 15), 0x846ca68b)
        return (((value ^ (value >>> 16)) >>> 0) % 0x7ffffffe) + 1
    }

    /**
     * 提取连续战斗的协议战报.
     */
    toResp(series: BattleSeriesResp): CombatSeriesResp {
        return {
            CompletedCount: series.battles.filter(row => row.result.PlayerWon).length,
            PlayerWon: series.won,
            TotalDuration: series.duration,
            Combats: series.battles.map(row => row.result)
        }
    }
}

/**
 * 同步模拟和实时挑战共用场次顺序, 只接收本场上下文生成的结果.
 */
export class CombatSeries {
    private readonly battles: BattleInfo[] = []

    private current?: ReturnType<CombatManager['createEncounter']>

    private duration = 0

    constructor(
        private requests: RunCombatReq[],
        private tables: DungeonTables,
        private combat: CombatTables,
        private save: SaveData
    ) {}

    /**
     * 失败或最后一场胜利即结束.
     */
    get finished() {
        return this.battles.length === this.requests.length || this.battles.at(-1)?.result.PlayerWon === false
    }

    /**
     * 返回已完成的连战结果.
     */
    get result(): BattleSeriesResp {
        if (!this.finished) throw Error('挑战尚未结束')
        return {battles: this.battles, duration: this.duration, won: this.battles.at(-1)!.result.PlayerWon}
    }

    /**
     * 当前场次结束后是否还有敌阵.
     */
    get hasNext() {
        return this.battles.length + 1 < this.requests.length
    }

    /**
     * 准备本场, 等待窗口加载后再启动.
     */
    next() {
        if (this.current || this.finished) throw Error('无法开始下一场战斗')
        this.current = CombatManager.inst().createEncounter(
            this.requests[this.battles.length]!,
            this.tables,
            this.combat,
            this.save
        )
        return this.current
    }

    /**
     * 领取已经完成的本场结果, 不允许传入客户端胜负.
     */
    collect() {
        if (!this.current?.context.result) throw Error('当前战斗尚未结束')
        const {context, tracks, stacks, equipment} = this.current
        const result = context.result!
        this.battles.push({result, tracks, stacks, equipment})
        this.duration = Math.fround(this.duration + result.Duration)
        this.current = undefined
    }

    /**
     * 同步模式使用相同的固定步长和结算流程.
     */
    run() {
        while (!this.finished) {
            const {context} = this.next()
            try {
                context.start()
                while (!context.stopped) context.tick(Math.fround(1 / TICK_RATE))
                this.collect()
            } finally {
                context.stop()
            }
        }
        return this.result
    }
}

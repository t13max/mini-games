import type {PrepareCombatReplayReq} from '../contracts/GameFlowContracts.ts'
import type {PrepareCombatReq, CompleteCombatReq} from '../contracts/CombatContracts.ts'
import type {
    StartCombatReq,
    RunCombatReq,
    StartCombatResp,
    GetCombatEventsReq,
    GetCombatFrameReq,
    GetCombatReportReq,
    StopCombatReq,
    CombatFrameResp,
    CombatEventsResp
} from '../contracts/CombatContracts.ts'
export type {StartCombatReq, RunCombatReq} from '../contracts/CombatContracts.ts'
import type {SaveData} from '../data/Datas.ts'
import {UuidUtils} from '../utils/UuidUtils.ts'
import {RandomUtils} from '../random/RandomUtils.ts'
import {getMonsterLevel, type DungeonTables} from '../gameplay/dungeon/DungeonChallenge.ts'
import {buildLoadout} from './CombatLoadout.ts'
import {CombatFactionIds, CombatModeType, CombatFinishReason, CombatRelationType} from './rule/CombatRuleTypes.ts'
import {Constants} from './Constants.ts'
import {defaults, describeEquipment, type CombatTables} from './CombatScenario.ts'
import type {ProjectileTracks} from './ProjectileModule.ts'
import {ServiceBase} from '../service/ServiceBase.ts'
import type {ITick, ITickRegistry} from '../service/TickManager.ts'
import {CombatContext} from './CombatContext.ts'
import {createCombatContext, runCombat} from './CombatFactory.ts'
import {FixedSpawnRule, WaveSpawnRule} from './rule/CombatRules.ts'

type CombatReport = ReturnType<typeof runCombat>['Report']

/**
 * 管理实时战斗, 独立试战及场景切换时待消费的战斗请求.
 */
export class CombatManager extends ServiceBase implements ITick {

    private readonly combats = new Map<number, CombatContext>()

    private instanceId = 0

    private pending?: unknown

    private pendingReplay?: CombatReport

    private scene = ''

    private completed?: CombatReport

    constructor(
        private readonly ticks?: ITickRegistry,
        private readonly profile?: {save: SaveData; tables: DungeonTables; combat?: CombatTables}
    ) {
        super()
    }

    /**
     * 最近一次战斗完成后应返回的场景名称.
     */
    get returnScene() {
        return this.scene
    }

    /**
     * 最近完成的结构化战报.
     */
    get lastReport() {
        return this.completed
    }

    /**
     * 注册到当前会话的固定帧服务.
     */
    override initialize() {
        this.ticks?.register(this)
    }

    /**
     * 注销帧更新并清理全部战斗.
     */
    override shutdown() {
        this.ticks?.unregister(this)
        for (const combat of this.ordered()) combat.stop()
        this.combats.clear()
        this.pending = this.pendingReplay = this.completed = undefined
        this.scene = ''
    }

    /**
     * 保存进入战斗场景后需要启动的请求.
     */
    prepare(req: PrepareCombatReq) {
        if (req.Scenario == null) throw Error('战斗场景请求不能为空')
        this.pending = req.Scenario
        this.scene = req.ReturnScene ?? ''
    }

    /**
     * 保存战斗场景完成后的战报.
     */
    complete(req: CompleteCombatReq) {
        this.completed = req.Report
    }

    /**
     * 保存进入战斗场景后需要播放的结构化战报.
     */
    prepareReplay(req: PrepareCombatReplayReq) {
        this.pendingReplay = req.Report
        this.scene = req.ReturnScene ?? ''
        this.complete(req)
    }

    /**
     * 读取并消费等待启动的场景战斗请求.
     */
    tryTakePrepared() {
        const request = this.pending
        this.pending = undefined
        return request
    }

    /**
     * 读取并消费等待播放的结构化战报.
     */
    tryTakeReplay() {
        const report = this.pendingReplay
        this.pendingReplay = undefined
        return report
    }

    /**
     * 读取当前存档的实际穿戴和阵容, 与独立场景共用单位装配.
     */
    private createCombatData(req: RunCombatReq) {
        if (!this.profile) throw Error('战斗未绑定存档')
        if (req.DungeonId <= 0 || !req.AttackerUnitIds.length) throw Error('战斗请求无效')
        const {save, tables, combat = defaults} = this.profile
        const dungeon = tables.DungeonTemplate.find(row => row.Id === req.DungeonId)
        if (!dungeon) throw Error('副本配置不存在')
        const units = req.AttackerUnitIds.map(id => {
            const unit = save.UnitMap[id]
            if (!unit) throw Error('单位不存在, UnitId=' + id)
            return unit
        })
        const monsterIds = req.MonsterIds?.length ? req.MonsterIds : dungeon.MonsterIds
        const seed = req.Seed || RandomUtils.forSave(save).next(1, 0x7fffffff)
        const team = units.map(unit => buildLoadout(save, unit))
        const config = {
            ...combat,
            EquipPresetTemplate: [...team.flatMap(row => row.presets), ...combat.EquipPresetTemplate]
        }
        const enemies = monsterIds.map(id => {
            const monster = tables.MonsterTemplate.find(row => row.Id === id)
            if (!monster) throw Error('怪物配置不存在: ' + id)
            return {
                FactionId: CombatFactionIds.Enemy,
                Position: '',
                TemplateId: monster.UnitId,
                Stage: monster.Stage,
                Quality: monster.Quality,
                Level: getMonsterLevel(monster.Level, req.EnemyLevelRate ?? Constants.MAX_RATE),
                Constellation: 0,
                EquipPresetIds: monster.EquipPresetIds,
                AccessoryTemplateIds: monster.AccessoryIds
            }
        })
        const request = {
            DungeonId: dungeon.Id,
            FormationType: dungeon.Type,
            Seed: seed,
            MaxDuration: Constants.DEFAULT_MAX_DURATION,
            ModeType: CombatModeType.Afk,
            Units: [...team.map(row => row.hero), ...enemies]
        }

        return {request, config, allocateId: () => UuidUtils.nextId(save)}
    }

    /**
     * 启动实时副本战斗.
     */
    startCombat(req: StartCombatReq) {
        const {request, config, allocateId} = this.createCombatData(req)
        const response = this.prepareScenarioCombat(request, config, allocateId)
        this.startPreparedCombat(response.CombatId)
        return response
    }

    /**
     * 执行单次战斗并保留回放轨迹, 不发放副本奖励.
     */
    runUnitsToEnd(req: RunCombatReq) {
        const {request, config, allocateId} = this.createCombatData(req)
        const tracks: ProjectileTracks = new Map()
        const stacks = new Map<number, {buffId: number; count: number}>()
        const result = this.runScenarioToEnd(request, config, tracks, stacks, allocateId)
        return {result, tracks, stacks, equipment: describeEquipment(request, config)}
    }

    /**
     * 同步执行存档战斗, 只返回战斗结果.
     */
    runToEnd(req: RunCombatReq) {
        return this.runUnitsToEnd(req).result
    }

    /**
     * 创建初始快照, 等待表现层准备完成.
     */
    prepareScenarioCombat(request: unknown, tables?: CombatTables, allocateId?: () => number): StartCombatResp {
        const combat = createCombatContext(
            request,
            tables,
            undefined,
            undefined,
            allocateId ?? (() => (this.profile ? UuidUtils.nextId(this.profile.save) : ++this.instanceId))
        )
        try {
            combat.prepare()
            const {ModeType, CombatId, DungeonId, Seed, TickRate, Units} = combat.report.toResp()
            this.combats.set(combat.id, combat)
            return {ModeType, CombatId, DungeonId, Seed, TickRate, Units}
        } catch (error) {
            combat.stop()
            throw error
        }
    }

    /**
     * 开始已准备的战斗.
     */
    startPreparedCombat(combatId: number) {
        const combat = this.getCombat(combatId)
        try {
            combat.start()
        } catch (error) {
            this.stopCombat({CombatId: combatId})
            throw error
        }
    }

    /**
     * 创建并启动实时战斗.
     */
    startScenarioCombat(request: unknown, tables?: CombatTables) {
        const response = this.prepareScenarioCombat(request, tables)
        this.startPreparedCombat(response.CombatId)
        return response
    }

    /**
     * 同步执行独立战斗, 实例编号和随机序列与实时战斗隔离.
     */
    runScenarioToEnd(...args: Parameters<typeof runCombat>) {
        return runCombat(...args)
    }

    /**
     * 查询当前帧及所有单位的状态.
     */
    getCombatFrame({CombatId}: GetCombatFrameReq): CombatFrameResp {
        const combat = this.getCombat(CombatId)
        const rules = combat.rules
        const result = combat.result
        return {
            ModeType: rules.modeType,
            CombatId,
            Tick: combat.tickCount,
            Time: combat.currentTime,
            Finished: combat.stopped,
            PlayerWon: result?.PlayerWon ?? false,
            FinishReason: result?.FinishReason ?? CombatFinishReason.None,
            WinnerFactionIds: result?.WinnerFactionIds.slice() ?? [],
            CurrentWave: rules.getRule(WaveSpawnRule)?.currentWave ?? rules.getRule(FixedSpawnRule)?.currentWave ?? 0,
            KillCount: combat.units.filter(
                unit => !unit.hp && rules.getRelation(1, unit.faction) === CombatRelationType.Enemy
            ).length,
            Units: [...combat.units]
                .sort((a, b) => a.id - b.id)
                .map(unit => ({
                    UnitId: unit.id,
                    UnitTemplateId: unit.template.Id,
                    FactionId: unit.faction,
                    Position: {...unit.pos},
                    Hp: unit.hp,
                    HpLimit: unit.maxHp,
                    Energy: unit.energy,
                    State: unit.state,
                    TargetUnitId: unit.targetId,
                    Dead: !unit.hp
                }))
        }
    }

    /**
     * 查询指定顺序号之后产生的战斗事件.
     */
    getCombatEvents({CombatId, AfterSequence}: GetCombatEventsReq): CombatEventsResp {
        if (!Number.isSafeInteger(AfterSequence) || AfterSequence < 0) throw Error('战斗事件请求参数无效')
        const Entries = this.getCombat(CombatId).report.eventsAfter(AfterSequence)
        return {CombatId, LastSequence: Entries.at(-1)?.Sequence ?? AfterSequence, Entries}
    }

    /**
     * 查询实时战斗的完整战报.
     */
    getCombatReport({CombatId}: GetCombatReportReq) {
        const combat = this.getCombat(CombatId)
        return combat.result?.Report ?? combat.report.toResp()
    }

    /**
     * 停止并释放一场实时战斗.
     */
    stopCombat({CombatId}: StopCombatReq) {
        this.getCombat(CombatId).stop()
        this.combats.delete(CombatId)
    }

    /**
     * 按编号顺序推进已开始的战斗.
     */
    tick(deltaTime: number) {
        for (const combat of this.ordered()) combat.tick(deltaTime)
    }

    private ordered() {
        return [...this.combats.values()].sort((a, b) => a.id - b.id)
    }

    private getCombat(id: number) {
        const combat = this.combats.get(id)
        if (!combat) throw Error('战斗不存在 ' + id)
        return combat
    }
}

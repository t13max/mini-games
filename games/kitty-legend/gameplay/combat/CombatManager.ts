import {getVanillaTables} from '../template/TemplateManager.ts'
import type {
    PrepareCombatReq,
    CompleteCombatReq,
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
import {createUnitInfo} from './event/CombatNotifications.ts'
import {DataManager} from '../data/DataManager.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import {DungeonManager, type DungeonTables} from '../dungeon/DungeonManager.ts'
import {buildLoadout} from './scenario/CombatLoadout.ts'
import {CombatFactionIds, CombatModeType, CombatFinishReason, CombatRelationType} from './rule/CombatRuleTypes.ts'
import {Constants} from './Constants.ts'
import {describeEquipment, type CombatTables} from './scenario/CombatScenario.ts'
import type {ProjectileTracks} from './projectile/ProjectileModule.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {TickManager, type ITick} from '../../framework/tick/TickManager.ts'
import {CombatContext} from './CombatContext.ts'
import {createCombatContext, runCombat} from './scenario/CombatFactory.ts'
import {FixedSpawnRule, WaveSpawnRule} from './rule/CombatRules.ts'

type CombatReport = ReturnType<typeof runCombat>['Report']

/**
 * 管理实时战斗, 独立试战及场景切换时待消费的战斗请求.
 */
export class CombatManager extends ServiceBase implements ITick {

    private readonly combats = new Map<number, CombatContext>()

    private instanceId = 0

    private pending?: unknown

    private scene = ''

    private completed?: CombatReport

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
     * 注册到固定帧服务.
     */
    override initialize() {
        TickManager.inst().register(this)
    }

    /**
     * 注销帧更新并清理全部战斗.
     */
    override shutdown() {
        TickManager.inst().unregister(this)
        for (const combat of this.ordered()) combat.stop()
        this.combats.clear()
        this.instanceId = 0
        this.pending = this.completed = undefined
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
     * 读取并消费等待启动的场景战斗请求.
     */
    tryTakePrepared() {
        const request = this.pending
        this.pending = undefined
        return request
    }

    /**
     * 读取当前存档的实际穿戴和阵容, 与独立场景共用单位装配.
     */
    private createCombatData(
        req: RunCombatReq,
        tables: DungeonTables,
        combat: CombatTables = getVanillaTables(),
        save = DataManager.inst().save
    ) {
        if (req.DungeonId <= 0 || !req.AttackerUnitIds.length) throw Error('战斗请求无效')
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
                Level: DungeonManager.inst().getMonsterLevel(monster.Level, req.EnemyLevelRate ?? Constants.MAX_RATE),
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

        return {request, config, allocateId: () => DataManager.inst().nextInstanceId(save)}
    }

    /**
     * 启动实时副本战斗.
     */
    startUnitsCombat(req: StartCombatReq, tables: DungeonTables, combat: CombatTables = getVanillaTables()) {
        const {request, config, allocateId} = this.createCombatData(req, tables, combat)
        const response = this.prepareCombat(request, config, allocateId)
        this.startPreparedCombat(response.CombatId)
        return response
    }

    /**
     * 连战逐场创建上下文, 编号仅从本次挑战的存档副本分配.
     */
    createEncounter(req: RunCombatReq, tables: DungeonTables, combat: CombatTables, save: SaveData) {
        const {request, config, allocateId} = this.createCombatData(req, tables, combat, save)
        const tracks: ProjectileTracks = new Map()
        const stacks = new Map<number, {buffId: number; count: number}>()
        const equipment = describeEquipment(request, config)
        const context = createCombatContext(request, config, tracks, stacks, allocateId)
        return {context, tracks, stacks, equipment}
    }

    /**
     * 执行单次战斗并保留回放轨迹, 不发放副本奖励.
     */
    runUnitsToEnd(req: RunCombatReq, tables: DungeonTables, combat: CombatTables = getVanillaTables()) {
        const {request, config, allocateId} = this.createCombatData(req, tables, combat)
        const tracks: ProjectileTracks = new Map()
        const stacks = new Map<number, {buffId: number; count: number}>()
        const result = this.runToEnd(request, config, tracks, stacks, allocateId)
        return {result, tracks, stacks, equipment: describeEquipment(request, config)}
    }

    /**
     * 创建初始快照, 等待表现层准备完成.
     */
    prepareCombat(request: unknown, tables?: CombatTables, allocateId?: () => number): StartCombatResp {
        const combat = createCombatContext(
            request,
            tables,
            undefined,
            undefined,
            allocateId ?? (() => ++this.instanceId)
        )
        try {
            combat.prepare()

            this.combats.set(combat.id, combat)
            return {
                ModeType: combat.rules.modeType,
                CombatId: combat.id,
                DungeonId: combat.dungeonId,
                Seed: combat.seed,
                TickRate: CombatContext.tickRate,
                Units: combat.units.map(unit => createUnitInfo(unit))
            }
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
    startCombat(request: unknown, tables?: CombatTables) {
        const response = this.prepareCombat(request, tables)
        this.startPreparedCombat(response.CombatId)
        return response
    }

    /**
     * 同步执行独立战斗, 实例编号和随机序列与实时战斗隔离.
     */
    runToEnd(...args: Parameters<typeof runCombat>) {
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

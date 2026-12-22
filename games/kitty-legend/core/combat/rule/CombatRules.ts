import type {SurvivalStageTemplate} from '../../template/SurvivalStageTemplate.ts'
import type {SurvivalWaveTemplate} from '../../template/SurvivalWaveTemplate.ts'
import type {CombatRuleModule} from './CombatRuleModule.ts'
import type {Fighter} from '../CombatScenario.ts'
import {
    CombatFactionIds,
    CombatFinishReason,
    CombatRelationType,
    type CombatResultData,
    type ICombatObjectiveRule,
    type ICombatRule,
    type ICombatSpawnRule,
    type ICombatWorldRule
} from './CombatRuleTypes.ts'

/**
 * 战斗规则基础实现.
 */
export abstract class CombatRuleBase implements ICombatRule {
    /**
     * 所属规则模块.
     */
    protected module!: CombatRuleModule

    /**
     * 规则执行顺序.
     */
    abstract readonly order: number

    /**
     * 挂载到规则模块.
     */
    onAttach(module: CombatRuleModule) {
        this.module = module
    }

    /**
     * 初始化规则.
     */
    initialize() {}

    /**
     * 推进规则.
     */
    tick(_deltaTime: number) {}

    /**
     * 销毁规则.
     */
    destroy() {}
}

/**
 * 管理阵营关系的通用规则.
 */
export class FactionRule extends CombatRuleBase {
    /**
     * 阵营规则优先执行.
     */
    readonly order = 0

    private readonly relations = new Map<string, CombatRelationType>()

    /**
     * 设置两个阵营之间的双向关系.
     */
    setRelation(firstFactionId: number, secondFactionId: number, relation: CombatRelationType) {
        this.relations.set(firstFactionId + '/' + secondFactionId, relation)
        this.relations.set(secondFactionId + '/' + firstFactionId, relation)
    }

    /**
     * 查询两个阵营之间的关系.
     */
    getRelation(sourceFactionId: number, targetFactionId: number) {
        if (sourceFactionId === targetFactionId) return CombatRelationType.Ally
        if (sourceFactionId === CombatFactionIds.Neutral || targetFactionId === CombatFactionIds.Neutral)
            return CombatRelationType.Neutral
        return this.relations.get(sourceFactionId + '/' + targetFactionId) ?? CombatRelationType.Enemy
    }

    /**
     * 销毁自定义阵营关系.
     */
    override destroy() {
        this.relations.clear()
    }
}

/**
 * 固定出生单位的规则.
 */
export class FixedSpawnRule extends CombatRuleBase implements ICombatSpawnRule {
    /**
     * 出生规则执行顺序.
     */
    readonly order = 100

    /**
     * 固定出生视为第一波.
     */
    readonly currentWave = 1
}

/**
 * 为塔防和生存玩法提供波次扩展点的规则.
 */
export class WaveSpawnRule extends CombatRuleBase implements ICombatSpawnRule {
    /**
     * 出生规则执行顺序.
     */
    readonly order = 100

    private readonly waves: SurvivalWaveTemplate[] = []

    private stage?: SurvivalStageTemplate

    private spawnCenter = {X: 0, Y: 0, Z: 0}

    private activeWaveIndex = -1

    private spawnedCount = 0

    private nextSpawnTime = 0

    private wave = 0

    /**
     * 当前波次.
     */
    get currentWave() {
        return this.wave
    }

    /**
     * 创建波次刷怪规则, 关卡 ID 为 0 时只提供波次扩展能力.
     */
    constructor(private readonly survivalStageId = 0) {
        super()
    }

    /**
     * 加载生存关卡并准备确定性刷怪调度.
     */
    override initialize() {
        if (this.survivalStageId <= 0) return
        const tables = this.module.context.tables
        const stage = tables.SurvivalStageTemplate.find(row => row.Id === this.survivalStageId)
        if (!stage) throw Error('生存玩法关卡配置不存在')
        const parts = stage.SpawnCenter.split('|')
        if (parts.length !== 3 || !parts.every(part => part.trim() && Number.isFinite(Math.fround(Number(part)))))
            throw Error('生存玩法出生中心格式无效')
        if (stage.Duration <= 0 || stage.SpawnRadius <= 0 || !stage.WaveIds.length) throw Error('生存玩法关卡配置无效')
        this.stage = stage
        const [X, Y, Z] = parts.map(part => Math.fround(Number(part)))
        this.spawnCenter = {X: X!, Y: Y!, Z: Z!}
        let previousStartTime = -1
        for (const id of stage.WaveIds) {
            const wave = tables.SurvivalWaveTemplate.find(row => row.Id === id)
            if (!wave) throw Error('生存玩法波次配置不存在')
            if (
                wave.StartTime < 0 ||
                wave.StartTime < previousStartTime ||
                wave.EndTime <= wave.StartTime ||
                wave.EndTime > stage.Duration ||
                wave.SpawnInterval <= 0 ||
                wave.SpawnCount <= 0 ||
                wave.MaxAlive <= 0 ||
                !wave.MonsterIds.length ||
                wave.MonsterIds.some(key => !tables.MonsterTemplate.some(row => row.Id === key))
            ) {
                throw Error('生存玩法波次配置无效')
            }
            this.waves.push(wave)
            previousStartTime = wave.StartTime
        }
    }

    /**
     * 按照逻辑时间推进波次并在圆周上生成怪物.
     */
    override tick() {
        if (!this.stage) return
        const now = Math.fround(this.module.context.currentTime + 0.000001)
        while (this.activeWaveIndex + 1 < this.waves.length && now >= this.waves[this.activeWaveIndex + 1]!.StartTime) {
            const wave = this.waves[++this.activeWaveIndex]!
            this.wave = this.activeWaveIndex + 1
            this.nextSpawnTime = Math.fround(wave.StartTime)
            this.module.context.onWaveStarted(this.wave, wave.Id)
        }
        if (this.activeWaveIndex < 0) return
        const wave = this.waves[this.activeWaveIndex]!
        while (now >= this.nextSpawnTime && this.nextSpawnTime < wave.EndTime) {
            this.spawnBatch(wave)
            const next = Math.fround(this.nextSpawnTime + Math.fround(wave.SpawnInterval))
            if (next <= this.nextSpawnTime) throw Error('生存玩法刷怪间隔过小')
            this.nextSpawnTime = next
        }
    }

    private spawnBatch(wave: SurvivalWaveTemplate) {
        const {units, tables, random, spawnMonster} = this.module.context
        const alive = units.filter(
            unit =>
                unit.hp > 0 &&
                this.module.getRelation(CombatFactionIds.Player, unit.faction) === CombatRelationType.Enemy
        )
        const count = Math.min(wave.SpawnCount, wave.MaxAlive - alive.length)
        const f = Math.fround
        for (let i = 0; i < count; i++) {
            const id = wave.MonsterIds[random.next(wave.MonsterIds.length)]
            const monster = tables.MonsterTemplate.find(row => row.Id === id)
            if (!monster) throw Error('生存玩法怪物配置不存在')
            const angle = random.nextDouble() * Math.PI * 2
            const radius = f(this.stage!.SpawnRadius)
            const {X, Y, Z} = this.spawnCenter
            spawnMonster(
                monster,
                {X: f(X + f(f(Math.cos(angle)) * radius)), Y, Z: f(Z + f(f(Math.sin(angle)) * radius))},
                -(1000000 + ++this.spawnedCount)
            )
        }
    }

    /**
     * 进入下一波.
     */
    advanceWave() {
        this.wave++
    }

    /**
     * 清理当前战斗的波次运行时状态.
     */
    override destroy() {
        this.waves.length = 0
        this.stage = undefined
        this.wave = this.spawnedCount = this.nextSpawnTime = 0
        this.activeWaveIndex = -1
    }
}

/**
 * 普通竞技场世界规则.
 */
export class ArenaWorldRule extends CombatRuleBase implements ICombatWorldRule {
    /**
     * 世界规则执行顺序.
     */
    readonly order = 200

    /**
     * 普通竞技场不使用路线.
     */
    readonly usesLanes = false
}

/**
 * 塔防路线世界规则.
 */
export class LaneWorldRule extends CombatRuleBase implements ICombatWorldRule {
    /**
     * 世界规则执行顺序.
     */
    readonly order = 200

    /**
     * 塔防世界使用路线.
     */
    readonly usesLanes = true
}

/**
 * 大地图安全区世界规则骨架.
 */
export class BattleRoyaleWorldRule extends ArenaWorldRule {
    /**
     * 安全区中心.
     */
    safeZoneCenter = {X: 0, Y: 0, Z: 0}

    /**
     * 安全区半径.
     */
    safeZoneRadius = 3.4028234663852886e38

    /**
     * 更新安全区, 供后续毒圈规则驱动.
     */
    setSafeZone(center: Fighter['pos'], radius: number) {
        this.safeZoneCenter = {...center}
        this.safeZoneRadius = radius
    }
}

/**
 * 以阵营消灭为结束条件的规则.
 */
export class EliminationObjectiveRule extends CombatRuleBase implements ICombatObjectiveRule {
    /**
     * 胜负规则最后执行.
     */
    readonly order = 1000

    constructor(private readonly playerFactionId: number, private readonly finishReason = CombatFinishReason.Elimination) {
        super()
    }

    protected get livingFactions() {
        return [...new Set(this.module.context.units.filter(u => u.hp > 0).map(u => u.faction))].sort((a, b) => a - b)
    }

    protected get durationReached() {
        const {maxDuration, currentTime} = this.module.context
        return maxDuration > 0 && currentTime >= maxDuration
    }

    /**
     * 检查玩家和敌方是否存活, 达到战斗时限时优先判定超时.
     */
    evaluate(): CombatResultData | undefined {
        const living = this.livingFactions
        const playerAlive = living.includes(this.playerFactionId)
        const hasEnemy = living.some(
            id => this.module.getRelation(this.playerFactionId, id) === CombatRelationType.Enemy
        )
        if (playerAlive && hasEnemy && !this.durationReached) return
        const reason = this.durationReached
            ? CombatFinishReason.Timeout
            : playerAlive
              ? CombatFinishReason.Elimination
              : this.finishReason
        return this.createResult(playerAlive && !hasEnemy, reason, living, this.durationReached)
    }

    protected createResult(
        PlayerWon: boolean,
        FinishReason: CombatFinishReason,
        living: number[],
        Timeout = false
    ): CombatResultData {
        const {units} = this.module.context
        return {
            PlayerWon,
            Timeout,
            FinishReason,
            WinnerFactionIds: Timeout
                ? []
                : PlayerWon
                  ? [this.playerFactionId]
                  : living.filter(id => this.module.getRelation(this.playerFactionId, id) === CombatRelationType.Enemy),
            SurvivorUnitIds: units
                .filter(u => u.hp > 0)
                .map(u => u.id)
                .sort((a, b) => a - b),
            CurrentWave: this.module.getRule(WaveSpawnRule)?.currentWave ?? 0,
            KillCount: units.filter(
                u => !u.hp && this.module.getRelation(CombatFactionIds.Player, u.faction) === CombatRelationType.Enemy
            ).length
        }
    }
}

/**
 * 塔防目标被摧毁时判负.
 */
export class TowerDefenseObjectiveRule extends EliminationObjectiveRule {
    constructor() {
        super(CombatFactionIds.Player, CombatFinishReason.BaseDestroyed)
    }
}

/**
 * 只剩一个非中立阵营时结束.
 */
export class LastFactionStandingObjectiveRule extends CombatRuleBase implements ICombatObjectiveRule {
    /**
     * 胜负规则最后执行.
     */
    readonly order = 1000

    /**
     * 检查是否只剩一个非中立阵营.
     */
    evaluate(): CombatResultData | undefined {
        const {units, maxDuration, currentTime} = this.module.context
        const alive = units.filter(unit => unit.hp > 0)
        const factions = [...new Set(alive.map(unit => unit.faction).filter(id => id !== CombatFactionIds.Neutral))]
        const Timeout = maxDuration > 0 && currentTime >= maxDuration
        if (factions.length > 1 && !Timeout) return
        return {
            PlayerWon: factions.length === 1 && factions[0] === CombatFactionIds.Player,
            Timeout,
            FinishReason: Timeout ? CombatFinishReason.Timeout : CombatFinishReason.LastFactionStanding,
            WinnerFactionIds: factions.length === 1 ? factions : [],
            SurvivorUnitIds: alive.map(unit => unit.id).sort((a, b) => a - b),
            CurrentWave: 0,
            KillCount: 0
        }
    }
}

/**
 * 限时生存玩法目标规则.
 */
export class SurvivalObjectiveRule extends EliminationObjectiveRule {
    constructor() {
        super(CombatFactionIds.Player)
    }

    /**
     * 玩家存活到最大时长时获胜.
     */
    override evaluate() {
        const playerAlive = this.module.context.units.some(u => u.faction === CombatFactionIds.Player && u.hp > 0)
        if (playerAlive && !this.durationReached) return
        return this.createResult(
            playerAlive && this.durationReached,
            this.durationReached ? CombatFinishReason.DurationReached : CombatFinishReason.Elimination,
            this.livingFactions
        )
    }
}

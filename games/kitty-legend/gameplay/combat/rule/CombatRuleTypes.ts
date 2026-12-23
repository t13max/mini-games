import type {MonsterTemplate} from '../../template/Templates.ts'
import type {CombatRuleModule} from './CombatRuleModule.ts'
import type {Fighter, CombatTables} from '../scenario/CombatScenario.ts'
import type {RandomUtils} from '../../../framework/random/RandomUtils.ts'

/**
 * 战斗玩法类型.
 */
export enum CombatModeType {
    /**
     * 固定阵容自动战斗.
     */
    Afk = 1,

    /**
     * 塔防玩法.
     */
    TowerDefense = 2,

    /**
     * 多阵营生存竞技玩法.
     */
    BattleRoyale = 3,

    /**
     * 限时生存玩法.
     */
    Survival = 4
}

/**
 * 战斗单位使用的 AI 职责类型.
 */
export enum UnitAiType {
    /**
     * 通用自动战斗单位.
     */
    AutoCombat = 1,

    /**
     * 跟随主角团行动的单位.
     */
    Follower = 2,

    /**
     * 生存玩法中主动追击玩家的怪物.
     */
    SurvivalMonster = 3,

    /**
     * 沿塔防路线推进的怪物.
     */
    LaneMonster = 4,

    /**
     * 不会主动追击的防御塔.
     */
    Tower = 5,

    /**
     * 拥有独立决策入口的首领单位.
     */
    Boss = 6,

    /**
     * 大地图生存竞技单位.
     */
    BattleRoyaleAgent = 7
}

/**
 * 两个阵营之间的关系.
 */
export enum CombatRelationType {
    /**
     * 互不影响.
     */
    Neutral = 0,

    /**
     * 友军关系.
     */
    Ally = 1,

    /**
     * 敌对关系.
     */
    Enemy = 2
}

/**
 * 战斗结束原因.
 */
export enum CombatFinishReason {
    /**
     * 没有产生结果.
     */
    None = 0,

    /**
     * 目标阵营被消灭.
     */
    Elimination = 1,

    /**
     * 防守目标被摧毁.
     */
    BaseDestroyed = 2,

    /**
     * 达到玩法要求的生存时间.
     */
    DurationReached = 3,

    /**
     * 只剩最后一个阵营.
     */
    LastFactionStanding = 4,

    /**
     * 战斗达到最大时长.
     */
    Timeout = 5
}

/**
 * 项目预留的固定阵营编号.
 */
export enum CombatFactionIds {
    /**
     * 中立阵营.
     */
    Neutral = 0,

    /**
     * 玩家阵营.
     */
    Player = 1,

    /**
     * 默认敌方阵营.
     */
    Enemy = 2
}

/**
 * 战斗规则读取的当前战场状态和事件入口.
 */
export interface CombatRuleContext {
    /**
     * 本场战斗单位.
     */
    readonly units: readonly Fighter[]

    /**
     * 当前战斗时间.
     */
    readonly currentTime: number

    /**
     * 最大战斗时长.
     */
    readonly maxDuration: number

    /**
     * 本场独立随机序列.
     */
    readonly random: RandomUtils

    /**
     * 生效的战斗配置.
     */
    readonly tables: CombatTables

    /**
     * 通知新一波敌人入场.
     */
    onWaveStarted(wave: number, templateId: number): void

    /**
     * 按规则生成怪物.
     */
    spawnMonster(monster: MonsterTemplate, position: Fighter['pos'], instanceId: number): void
}

/**
 * 战斗胜负快照. 战报编号, 时间与副本元数据由战报模块补充.
 */
export interface CombatResultData {
    /**
     * 玩家是否胜利.
     */
    PlayerWon: boolean

    /**
     * 是否超时.
     */
    Timeout: boolean

    /**
     * 战斗结束原因.
     */
    FinishReason: CombatFinishReason

    /**
     * 获胜阵营编号.
     */
    WinnerFactionIds: number[]

    /**
     * 存活单位编号.
     */
    SurvivorUnitIds: number[]

    /**
     * 当前波次.
     */
    CurrentWave: number

    /**
     * 击杀数量.
     */
    KillCount: number
}

/**
 * 可组合战斗规则.
 */
export interface ICombatRule {
    /**
     * 规则执行顺序, 数值较小的规则先执行.
     */
    readonly order: number

    /**
     * 挂载到规则模块.
     */
    onAttach(module: CombatRuleModule): void

    /**
     * 初始化规则.
     */
    initialize(): void

    /**
     * 推进规则.
     */
    tick(deltaTime: number): void

    /**
     * 销毁规则并释放状态.
     */
    destroy(): void
}

/**
 * 负责判断战斗结果的规则.
 */
export interface ICombatObjectiveRule extends ICombatRule {
    /**
     * 尝试生成当前战斗结果.
     */
    evaluate(): CombatResultData | undefined
}

/**
 * 负责单位出生节奏的规则.
 */
export interface ICombatSpawnRule extends ICombatRule {
    /**
     * 当前已经进入的波次.
     */
    readonly currentWave: number
}

/**
 * 负责地图语义的规则.
 */
export interface ICombatWorldRule extends ICombatRule {
    /**
     * 玩法是否使用路线导航.
     */
    readonly usesLanes: boolean
}

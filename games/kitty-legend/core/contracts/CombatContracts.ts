import type {CombatModeType, CombatAiProfileType, CombatFinishReason} from '../combat/rule/CombatRuleTypes.ts'
import type {CombatReportResp, CombatReportUnitInfo, CombatReportEntryInfo} from './CombatReportContracts.ts'
import type {Position} from '../combat/math/CombatVector3.ts'
import type {UnitState} from '../combat/unit/ai/UnitState.ts'

/**
 * 启动实时战斗请求.
 */
export interface StartCombatReq {
    /**
     * 副本模板 ID.
     */
    DungeonId: number

    /**
     * 战斗随机种子, 0 表示从存档随机源生成.
     */
    Seed?: number

    /**
     * 进攻方单位实例 ID 集合.
     */
    AttackerUnitIds: readonly number[]

    /**
     * 防守方怪物模板 ID 集合, 为空时使用副本配置.
     */
    MonsterIds?: readonly number[]
}

/**
 * 运行战斗请求.
 */
export interface RunCombatReq {
    /**
     * 副本模板 ID.
     */
    DungeonId: number

    /**
     * 战斗随机种子, 0 表示从存档随机源生成.
     */
    Seed?: number

    /**
     * 进攻方单位实例 ID 集合.
     */
    AttackerUnitIds: readonly number[]

    /**
     * 防守方怪物模板 ID 集合, 为空时使用副本配置.
     */
    MonsterIds?: readonly number[]

    /**
     * 防守方怪物等级比例, 百分比.
     */
    EnemyLevelRate?: number
}

/**
 * 使用 JSON 场景数据运行独立战斗请求.
 */
export interface RunScenarioCombatReq {
    /**
     * 战斗玩法类型.
     */
    ModeType: CombatModeType

    /**
     * 用于战报标识的副本模板 ID, 可以为 0.
     */
    DungeonId: number

    /**
     * 战斗随机种子.
     */
    Seed: number

    /**
     * 用于默认站位的玩法类型.
     */
    FormationType: number

    /**
     * 战斗最长持续时间, 0 表示使用战斗配置.
     */
    MaxDuration: number

    /**
     * 生存玩法关卡模板 ID, 非生存玩法必须为 0.
     */
    SurvivalStageId: number

    /**
     * 全部初始参战单位.
     */
    Units: ScenarioCombatUnitInfo[]
}

/**
 * 独立战斗中的单位数据.
 */
export interface ScenarioCombatUnitInfo {
    /**
     * 所属阵营 ID.
     */
    FactionId: number

    /**
     * 单位使用的 AI 职责类型.
     */
    AiProfile: CombatAiProfileType

    /**
     * 单位模板 ID.
     */
    TemplateId: number

    /**
     * 单位等级.
     */
    Level: number

    /**
     * 单位额外品质.
     */
    Quality: number

    /**
     * 单位命座.
     */
    Constellation: number

    /**
     * 单位成长阶段, 0 为初始, 1 为进化, 2 为觉醒.
     */
    Stage: number

    /**
     * 装备预设 ID 集合.
     */
    EquipPresetIds: number[]

    /**
     * 饰品模板 ID 集合.
     */
    AccessoryTemplateIds: number[]

    /**
     * 战斗坐标, 格式为 x|y|z, 为空时使用阵容默认站位.
     */
    Position: string
}

/**
 * 运行战斗响应.
 */
export interface RunCombatResp {
    /**
     * 战斗玩法类型.
     */
    ModeType: CombatModeType

    /**
     * 战斗实例 ID.
     */
    CombatId: number

    /**
     * 副本模板 ID.
     */
    DungeonId: number

    /**
     * 战斗随机种子.
     */
    Seed: number

    /**
     * 玩家阵营是否获胜.
     */
    PlayerWon: boolean

    /**
     * 战斗结束原因.
     */
    FinishReason: CombatFinishReason

    /**
     * 获胜阵营 ID 集合.
     */
    WinnerFactionIds: number[]

    /**
     * 战斗是否超时.
     */
    Timeout: boolean

    /**
     * 战斗执行的逻辑 Tick 数.
     */
    TickCount: number

    /**
     * 战斗逻辑持续时间.
     */
    Duration: number

    /**
     * 战斗结束时进入的波次.
     */
    CurrentWave: number

    /**
     * 玩家阵营累计击杀的敌方单位数量.
     */
    KillCount: number

    /**
     * 完整战报.
     */
    Report: CombatReportResp
}

/**
 * 启动实时战斗响应.
 */
export interface StartCombatResp {
    /**
     * 战斗玩法类型.
     */
    ModeType: CombatModeType

    /**
     * 战斗实例 ID.
     */
    CombatId: number

    /**
     * 副本模板 ID.
     */
    DungeonId: number

    /**
     * 战斗随机种子.
     */
    Seed: number

    /**
     * 逻辑 Tick 频率.
     */
    TickRate: number

    /**
     * 参战单位初始快照.
     */
    Units: CombatReportUnitInfo[]
}

/**
 * 查询实时战斗帧请求.
 */
export interface GetCombatFrameReq {
    /**
     * 战斗实例 ID.
     */
    CombatId: number
}

/**
 * 实时战斗单位帧数据.
 */
export interface CombatUnitFrameInfo {
    /**
     * 战斗单位实例 ID.
     */
    UnitId: number

    /**
     * 单位模板 ID.
     */
    UnitTemplateId: number

    /**
     * 单位所属阵营 ID.
     */
    FactionId: number

    /**
     * 单位逻辑位置.
     */
    Position: Position

    /**
     * 当前生命值.
     */
    Hp: number

    /**
     * 生命值上限.
     */
    HpLimit: number

    /**
     * 当前能量.
     */
    Energy: number

    /**
     * 当前 AI 状态.
     */
    State: UnitState

    /**
     * 当前目标单位 ID.
     */
    TargetUnitId: number

    /**
     * 单位是否已经死亡.
     */
    Dead: boolean
}

/**
 * 实时战斗帧响应.
 */
export interface CombatFrameResp {
    /**
     * 战斗玩法类型.
     */
    ModeType: CombatModeType

    /**
     * 战斗实例 ID.
     */
    CombatId: number

    /**
     * 当前逻辑 Tick.
     */
    Tick: number

    /**
     * 当前逻辑时间.
     */
    Time: number

    /**
     * 战斗是否已经结束.
     */
    Finished: boolean

    /**
     * 玩家阵营是否获胜.
     */
    PlayerWon: boolean

    /**
     * 战斗结束原因.
     */
    FinishReason: CombatFinishReason

    /**
     * 获胜阵营 ID 集合.
     */
    WinnerFactionIds: number[]

    /**
     * 当前已经进入的波次.
     */
    CurrentWave: number

    /**
     * 玩家阵营累计击杀的敌方单位数量.
     */
    KillCount: number

    /**
     * 全部单位的当前帧数据.
     */
    Units: CombatUnitFrameInfo[]
}

/**
 * 查询新增战斗事件请求.
 */
export interface GetCombatEventsReq {
    /**
     * 战斗实例 ID.
     */
    CombatId: number

    /**
     * 已经消费的最后一个事件顺序号.
     */
    AfterSequence: number
}

/**
 * 新增战斗事件响应.
 */
export interface CombatEventsResp {
    /**
     * 战斗实例 ID.
     */
    CombatId: number

    /**
     * 本次返回后的最后一个事件顺序号.
     */
    LastSequence: number

    /**
     * 新增战斗事件.
     */
    Entries: CombatReportEntryInfo[]
}

/**
 * 停止并释放实时战斗请求.
 */
export interface StopCombatReq {
    /**
     * 战斗实例 ID.
     */
    CombatId: number
}

/**
 * 查询完整战报请求.
 */
export interface GetCombatReportReq {
    /**
     * 战斗实例 ID.
     */
    CombatId: number
}

/**
 * 准备进入 Combat 场景的请求.
 */
export interface PrepareCombatReq {
    /**
     * 即将在 Combat 场景运行的双方阵容和战斗参数.
     */
    Scenario: RunScenarioCombatReq

    /**
     * 战斗结束后返回的场景名称.
     */
    ReturnScene: string
}

/**
 * Combat 场景完成一场战斗的请求.
 */
export interface CompleteCombatReq {
    /**
     * 本场战斗的完整结构化战报.
     */
    Report: CombatReportResp
}

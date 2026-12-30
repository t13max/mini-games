import type {CombatReportEventType} from '../combat/report/CombatReportEventType.ts'
import type {Position} from '../combat/math/CombatVector3.ts'
import type {SkillAnimationType} from '../combat/unit/skill/SkillAnimationType.ts'
import type {SkillInterruptReason} from '../combat/unit/skill/SkillInterruptReason.ts'
import type {SkillState} from '../combat/unit/skill/SkillState.ts'
import type {AttrKey} from '../combat/unit/attr/AttrKey.ts'
import type {DamageType, DamageSource, DotType} from '../combat/damage/Enums.ts'
import type {UnitState} from '../combat/unit/ai/UnitState.ts'
import type {TipsType} from '../combat/tips/TipsType.ts'
import type {UnitCombatStyle} from '../combat/unit/UnitCombatStyle.ts'
import type {UnitRigSize} from '../combat/unit/UnitRigSize.ts'
import type {CombatModeType, CombatFinishReason} from '../combat/rule/CombatRuleTypes.ts'
import type {NavMode} from '../combat/unit/NavMode.ts'

/**
 * 单条战报事件响应.
 */
export interface CombatReportEntryInfo {
    /**
     * 事件顺序号.
     */
    Sequence: number

    /**
     * 发生事件的逻辑 Tick.
     */
    Tick: number

    /**
     * 发生事件的逻辑时间.
     */
    Time: number

    /**
     * 战报事件类型.
     */
    EventType: CombatReportEventType

    /**
     * 所属行动 ID, 0 表示不属于某次技能行动.
     */
    ActionId: number

    /**
     * 事件发起单位 ID.
     */
    SourceUnitId: number

    /**
     * 事件目标单位 ID.
     */
    TargetUnitId: number

    /**
     * 关联的技能模板 ID.
     */
    SkillId: number

    /**
     * 关联的技能效果模板 ID.
     */
    ImpactId: number

    /**
     * 关联的 Buff 模板 ID, 负数表示装备提供的 BuffEffect ID.
     */
    BuffId: number

    /**
     * 关联的投射物实例 ID.
     */
    ProjectileId: number

    /**
     * 关联的投射物模板 ID.
     */
    ProjectileTemplateId: number

    /**
     * 事件发生位置.
     */
    Position: Position

    /**
     * 事件目标位置.
     */
    TargetPosition: Position

    /**
     * 事件表现持续时间.
     */
    Duration: number

    /**
     * 同类行动的逻辑间隔.
     */
    Interval: number

    /**
     * 技能释放动画类型.
     */
    AnimationType: SkillAnimationType

    /**
     * 技能释放动画变体.
     */
    AnimationVariant: number

    /**
     * 技能行动中断原因.
     */
    InterruptReason: SkillInterruptReason

    /**
     * 技能行动中断时的技能状态.
     */
    SkillState: SkillState

    /**
     * 发生变化的属性.
     */
    AttributeKey: AttrKey

    /**
     * 伤害类型.
     */
    DamageType: DamageType

    /**
     * 伤害来源.
     */
    DamageSource: DamageSource

    /**
     * 持续伤害流派.
     */
    DotType: DotType

    /**
     * 是否暴击.
     */
    Critical: boolean

    /**
     * 是否闪避.
     */
    Missed: boolean

    /**
     * 单位状态.
     */
    State: UnitState

    /**
     * 战斗提示类型.
     */
    TipsType: TipsType

    /**
     * 事件主要数值.
     */
    Value: number

    /**
     * 事件发生前的数值.
     */
    OldValue: number

    /**
     * 事件发生后的数值.
     */
    NewValue: number

    /**
     * 事件补充说明.
     */
    Message: string
}

/**
 * 战报中的单位位置关键帧.
 */
export interface CombatReportPositionInfo {
    /**
     * 发生位置采样的逻辑 Tick.
     */
    Tick: number

    /**
     * 发生位置采样的逻辑时间.
     */
    Time: number

    /**
     * 战斗单位实例 ID.
     */
    UnitId: number

    /**
     * 单位逻辑位置.
     */
    Position: Position

    /**
     * 当前目标单位 ID.
     */
    TargetUnitId: number

    /**
     * 当前单位状态.
     */
    State: UnitState
}

/**
 * 战报中的参战单位快照.
 */
export interface CombatReportUnitInfo {
    /**
     * 战斗单位实例 ID.
     */
    UnitId: number

    /**
     * 单位模板 ID.
     */
    UnitTemplateId: number

    /**
     * 战斗开始时的单位名称.
     */
    Name: string

    /**
     * 单位所属阵营 ID.
     */
    FactionId: number

    /**
     * 该单位在所属阵营中的序号.
     */
    CampIndex: number

    /**
     * 是否为战斗中产生的召唤单位.
     */
    IsSummon: boolean

    /**
     * 该单位是否已解锁大招.
     */
    HasUltimate: boolean

    /**
     * 战斗开始时的单位位置.
     */
    InitialPosition: Position

    /**
     * 战斗开始时的生命值.
     */
    InitialHp: number

    /**
     * 战斗开始时的生命值上限.
     */
    InitialHpLimit: number

    /**
     * 角色模型资源标识.
     */
    Model: string

    /**
     * 左手模型资源标识.
     */
    LeftHandModel: string

    /**
     * 右手模型资源标识.
     */
    RightHandModel: string

    /**
     * 单位作战形态.
     */
    CombatStyle: UnitCombatStyle

    /**
     * 单位模型骨骼尺寸.
     */
    RigSize: UnitRigSize
}

/**
 * 完整战报响应.
 */
export interface CombatReportResp {
    /**
     * 战斗实例 ID.
     */
    CombatId: number

    /**
     * 战斗随机种子.
     */
    Seed: number

    /**
     * 副本模板 ID.
     */
    DungeonId: number

    /**
     * 战斗玩法类型.
     */
    ModeType: CombatModeType

    /**
     * 战斗执行模式.
     */
    ExecutionMode: NavMode

    /**
     * 逻辑 Tick 频率.
     */
    TickRate: number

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
     * 战斗是否因达到时限结束.
     */
    Timeout: boolean

    /**
     * 战斗结束时进入的波次.
     */
    CurrentWave: number

    /**
     * 玩家阵营累计击杀的敌方单位数量.
     */
    KillCount: number

    /**
     * 参战单位快照.
     */
    Units: CombatReportUnitInfo[]

    /**
     * 按时间排列的单位位置关键帧.
     */
    PositionFrames: CombatReportPositionInfo[]

    /**
     * 按发生顺序排列的战报事件.
     */
    Entries: CombatReportEntryInfo[]
}

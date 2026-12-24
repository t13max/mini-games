import type {CombatReportEntryInfo} from '../../contracts/CombatReportContracts.ts'
import type {IBuffBox} from '../unit/buff/BuffBox.ts'
import type {BuffPurpose} from '../unit/buff/BuffPurpose.ts'
import type {DestroyReason} from '../unit/buff/DestroyReason.ts'
import type {DamageResult} from '../damage/DamageResult.ts'
import {TryCombatEvent, type IOnCombatEvent} from './Interfaces.ts'
import type {DamageMode, DamageSource, DamageType, DotType} from '../damage/Enums.ts'
import type {SkillType} from '../unit/skill/SkillType.ts'
import type {TipsType} from '../tips/TipsType.ts'
import type {AttrKey} from '../unit/attr/AttrKey.ts'
import type {CombatResultData} from '../rule/CombatRuleTypes.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'
import type {Position} from '../math/CombatVector3.ts'
import type {UnitState} from '../unit/ai/UnitState.ts'
import type {SkillState} from '../unit/skill/SkillState.ts'
import type {SkillAnimationType} from '../unit/skill/SkillAnimationType.ts'
import type {SkillInterruptReason} from '../unit/skill/SkillInterruptReason.ts'

/**
 * 战斗通知只在本场战斗内同步分发.
 */
abstract class CombatEvent implements IOnCombatEvent {}

/**
 * 战斗已完成初始装配.
 */
export class OnCombatPreparedEvent extends CombatEvent {}

/**
 * 战斗开始.
 */
export class OnCombatStartedEvent extends CombatEvent {}

/**
 * 新波次开始.
 */
export class OnCombatWaveStartedEvent extends CombatEvent {
    constructor(readonly wave: number, readonly waveTemplateId: number) {
        super()
    }
}

/**
 * 战斗结束.
 */
export class OnCombatFinishedEvent extends CombatEvent {
    constructor(readonly result: CombatResultData) {
        super()
    }
}

/**
 * 采样指定单位的逻辑位置.
 */
export class OnUnitPositionSampledEvent extends CombatEvent {
    constructor(readonly unit: Fighter) {
        super()
    }
}

/**
 * 单位发生状态变化.
 */
export class OnUnitStateChangedEvent extends CombatEvent {
    constructor(readonly unitId: number, readonly state: UnitState) {
        super()
    }
}

/**
 * 开始施放技能.
 */
export class OnSkillCastEvent extends CombatEvent {
    constructor(
        readonly actionId: number,
        readonly generatorId: number,
        readonly targetId: number,
        readonly skillId: number,
        readonly position: Position,
        readonly targetPosition: Position,
        readonly duration: number,
        readonly interval: number,
        readonly animationType: SkillAnimationType,
        readonly animationVariant: number
    ) {
        super()
    }
}

/**
 * 技能前摇完成, 开始释放效果.
 */
export class OnSkillReleasedEvent extends CombatEvent {
    constructor(
        readonly actionId: number,
        readonly generatorId: number,
        readonly targetId: number,
        readonly skillId: number,
        readonly duration: number
    ) {
        super()
    }
}

/**
 * 当前技能被打断.
 */
export class OnSkillInterruptedEvent extends CombatEvent {
    constructor(
        readonly actionId: number,
        readonly generatorId: number,
        readonly skillId: number,
        readonly reason: SkillInterruptReason,
        readonly skillState: SkillState
    ) {
        super()
    }
}

/**
 * 单位最终属性变化.
 */
export class OnAttributeUpdateEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly attrKey: AttrKey,
        readonly oldValue: number,
        readonly newValue: number,
        readonly add: boolean,
        readonly action: CombatAction = {ActionId: 0, SkillId: 0}
    ) {
        super()
    }
}

/**
 * 通用层数变更, 区分增加层数和消耗层数.
 */
export class OnStackChangedEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly effectTemplateId: number,
        readonly value: number,
        readonly current: number,
        readonly isConsumed: boolean,
        readonly actionId = 0,
        readonly skillId = 0
    ) {
        super()
    }
}

/**
 * 战斗事件所属的行动.
 */
export interface CombatAction {
    /**
     * 本场行动序号.
     */
    readonly ActionId: number

    /**
     * 技能编号.
     */
    readonly SkillId: number
}

/**
 * 普攻或技能已经执行, 命中回调不重复触发.
 */
export class OnSkillExecutedEvent extends CombatEvent {
    constructor(readonly generatorId: number, readonly skillType: SkillType, readonly action: CombatAction) {
        super()
    }
}

/**
 * 闪避成功.
 */
export class OnDodgeEvent extends CombatEvent {
    constructor(readonly generatorId: number, readonly targetId: number, readonly action: CombatAction) {
        super()
    }
}

/**
 * 伤害已经扣除生命. 记录本次实际伤害, 执行处决时不允许免死.
 */
export class OnDamageEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly action: CombatAction,
        readonly damageSource: DamageSource,
        readonly damageType: DamageType,
        readonly dotType: DotType,
        readonly value: number,
        readonly critical: boolean,
        readonly execution: boolean,
        readonly skillType: SkillType
    ) {
        super()
    }
}

/**
 * 请求给目标恢复生命, 加成与溢出在生命周期模块计算.
 */
export class OnReadyToAddHpEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly value: number,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 恢复生命结算完成.
 */
export class OnHealEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly value: number,
        readonly overflow: number,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 免死保护已经触发.
 */
export class OnDeathPreventedEvent extends CombatEvent {
    constructor(readonly generatorId: number, readonly action: CombatAction) {
        super()
    }
}

/**
 * 单位头顶气泡提示.
 */
export class OnBubbleTipsEvent extends CombatEvent {
    constructor(readonly targetId: number, readonly tipsType: TipsType, readonly action: CombatAction) {
        super()
    }
}

/**
 * 单位阵亡.
 */
export class OnUnitDeadEvent extends CombatEvent {
    constructor(readonly generatorId: number, readonly targetId: number, readonly action: CombatAction) {
        super()
    }
}

/**
 * 攻击动作完成.
 */
export class OnActionEvent extends CombatEvent {
    constructor(readonly generatorId: number, readonly action: CombatAction) {
        super()
    }
}

/**
 * 执行技能效果.
 */
export class OnImpactExecutedEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly impactId: number,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 增益已挂载.
 */
export class OnBuffHookEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly buffId: number,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 增益已卸载.
 */
export class OnDisposedBuffEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly buffId: number,
        readonly reason: string,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 单位已复活.
 */
export class OnUnitRespawnEvent extends CombatEvent {
    constructor(readonly targetId: number, readonly action: CombatAction) {
        super()
    }
}

/**
 * 投射物发射.
 */
export class OnProjectileLaunchedEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly projectileId: number,
        readonly projectileTemplateId: number,
        readonly position: Position,
        readonly targetPosition: Position,
        readonly duration: number,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 投射物命中.
 */
export class OnProjectileHitEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly projectileId: number,
        readonly projectileTemplateId: number,
        readonly position: Position,
        readonly targetPosition: Position,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 目标抵抗了本次增益挂载.
 */
export class OnBuffResistEvent extends CombatEvent {
    constructor(readonly targetId: number, readonly purpose: number) {
        super()
    }
}

/**
 * 伤害计算完成, 按目标顺序扣除生命.
 */
export class OnReadyToSubHpEvent extends CombatEvent {
    /**
     * 任一目标受到暴击时返回真.
     */
    isCritical() {
        for (const result of this.damageMap.values()) if (result.critical) return true
        return false
    }

    constructor(
        readonly generatorId: number,
        readonly damageMap: ReadonlyMap<number, DamageResult>,
        readonly damageSource: DamageSource,
        readonly dotType: DotType,
        readonly ignoreShield: boolean,
        readonly mode: DamageMode,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 普攻攻击特效结算, 额外触发不重复普攻本体.
 */
export class OnAttackEffectEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly skillId: number,
        readonly targetIds: readonly number[],
        readonly isAdditional: boolean,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 尝试销毁增益.
 */
export class TryDisposedBuffEvent extends TryCombatEvent {
    constructor(readonly buffBox: IBuffBox, readonly destroyReason: DestroyReason) {
        super()
    }
}

/**
 * 尝试激活增益.
 */
export class TryActiveBuffEvent extends TryCombatEvent {
    constructor(readonly buffBox: IBuffBox) {
        super()
    }
}

/**
 * 增益已经激活.
 */
export class OnBuffActiveEvent extends CombatEvent {
    constructor(readonly buffBox: IBuffBox) {
        super()
    }
}

/**
 * 移除指定用途的增益.
 */
export class OnBuffRemoveEvent extends CombatEvent {
    constructor(readonly ownerId: number, readonly buffPurpose: BuffPurpose) {
        super()
    }
}

/**
 * 强制移除指定战斗单位.
 */
export class OnForceDeadEvent extends CombatEvent {
    constructor(readonly deadList: readonly number[]) {
        super()
    }
}

/**
 * 一次性免死效果已经消耗.
 */
export class OnDeathProtectionConsumedEvent extends CombatEvent {
    constructor(readonly targetId: number, readonly action: CombatAction) {
        super()
    }
}

/**
 * 成功处决指定目标.
 */
export class OnExecuteSuccessEvent extends CombatEvent {
    constructor(readonly generatorId: number, readonly targetId: number, readonly action: CombatAction) {
        super()
    }
}

/**
 * 伤害上限生效, 保留截断前后的值.
 */
export class OnDamageCappedEvent extends CombatEvent {
    constructor(
        readonly targetId: number,
        readonly originalDamage: number,
        readonly cappedDamage: number,
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 驱散完成后通知目标本次被驱散的增益.
 */
export class OnBuffBreakupEvent extends CombatEvent {
    constructor(
        readonly generatorId: number,
        readonly targetId: number,
        readonly breakupList: readonly IBuffBox[],
        readonly action: CombatAction
    ) {
        super()
    }
}

/**
 * 反伤结算通知.
 */
export class OnBacklashEvent extends CombatEvent {
    constructor(readonly targetId: number, readonly damage: DamageResult) {
        super()
    }
}

/**
 * 反击结算通知.
 */
export class OnStrikeBackEvent extends CombatEvent {
    constructor(readonly targetId: number, readonly damage: DamageResult) {
        super()
    }
}

/**
 * 目标护盾破裂.
 */
export class OnShieldBreakEvent extends CombatEvent {
    constructor(readonly targetId: number, readonly action: CombatAction) {
        super()
    }
}

/**
 * 单位加入战场, 区分初始阵容, 波次怪物和召唤物.
 */
export class OnUnitAddedEvent extends CombatEvent {
    constructor(
        readonly unit: Fighter,
        readonly factionId: number,
        readonly spawned: boolean,
        readonly action: CombatAction,
        readonly isSummon = false
    ) {
        super()
    }
}

/**
 * 一次已发生的表现通知, 实时窗口与战报独立订阅.
 */
export class OnCombatEntryEvent implements IOnCombatEvent {
    constructor(readonly entry: CombatReportEntryInfo) {}
}

import {
    OnUnitAddedEvent,
    OnActionEvent,
    OnImpactExecutedEvent,
    OnBuffHookEvent,
    OnDisposedBuffEvent,
    OnUnitRespawnEvent,
    OnProjectileLaunchedEvent,
    OnProjectileHitEvent,
    OnAttributeUpdateEvent,
    OnHealEvent,
    OnDamageEvent,
    OnDodgeEvent,
    OnUnitDeadEvent,
    OnBubbleTipsEvent,
    OnCombatPreparedEvent,
    OnCombatStartedEvent,
    OnCombatWaveStartedEvent,
    OnCombatFinishedEvent,
    OnUnitPositionSampledEvent,
    OnUnitStateChangedEvent,
    OnSkillCastEvent,
    OnSkillReleasedEvent,
    OnSkillInterruptedEvent
} from '../event/Events.ts'
import {CombatModuleBase} from '../CombatModuleBase.ts'
import {CombatFinishReason} from '../rule/CombatRuleTypes.ts'
import {UnitState} from '../unit/ai/UnitState.ts'
import {CombatReportEventType} from './CombatReportEventType.ts'

/**
 * 订阅战斗通知并按触发顺序生成战报.
 */
export class CombatReportModule extends CombatModuleBase {
    private readonly subscriptions: Array<() => void> = []

    /**
     * 在单位和被动初始化前挂载记录器.
     */
    override initialize() {
        if (this.subscriptions.length) return
        const {combatEventBus: bus, report, action} = this.context
        this.subscriptions.push(
            bus.register(
                OnUnitAddedEvent,
                event => {
                    const unit = event.unit
                    report.registerUnit(unit, event.isSummon)
                    if (!event.spawned) return
                    report.addPosition(unit)
                    report.add(CombatReportEventType.UnitSpawned, {
                        ...event.action,
                        SourceUnitId: unit.id,
                        TargetUnitId: unit.id,
                        Position: unit.pos
                    })
                },
                100
            ),
            bus.register(
                OnActionEvent,
                event => report.add(CombatReportEventType.Action, {...event.action, SourceUnitId: event.generatorId}),
                100
            ),
            bus.register(
                OnImpactExecutedEvent,
                event =>
                    report.add(CombatReportEventType.Impact, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId,
                        ImpactId: event.impactId
                    }),
                100
            ),
            bus.register(
                OnBuffHookEvent,
                event =>
                    report.add(CombatReportEventType.BuffAdded, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId,
                        BuffId: event.buffId
                    }),
                100
            ),
            bus.register(
                OnDisposedBuffEvent,
                event =>
                    report.add(CombatReportEventType.BuffRemoved, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId,
                        BuffId: event.buffId,
                        Message: event.reason
                    }),
                100
            ),
            bus.register(
                OnUnitRespawnEvent,
                event =>
                    report.add(CombatReportEventType.UnitRespawned, {...event.action, TargetUnitId: event.targetId}),
                100
            ),
            bus.register(
                OnProjectileLaunchedEvent,
                event =>
                    report.add(CombatReportEventType.ProjectileLaunched, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId,
                        ProjectileId: event.projectileId,
                        ProjectileTemplateId: event.projectileTemplateId,
                        Position: event.position,
                        TargetPosition: event.targetPosition,
                        Duration: event.duration
                    }),
                100
            ),
            bus.register(
                OnProjectileHitEvent,
                event =>
                    report.add(CombatReportEventType.ProjectileHit, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId,
                        ProjectileId: event.projectileId,
                        ProjectileTemplateId: event.projectileTemplateId,
                        Position: event.position,
                        TargetPosition: event.targetPosition
                    }),
                100
            ),
            bus.register(
                OnAttributeUpdateEvent,
                event =>
                    report.add(CombatReportEventType.AttributeChanged, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId,
                        AttributeKey: event.attrKey,
                        OldValue: event.oldValue,
                        NewValue: event.newValue,
                        Value: Math.fround(event.newValue - event.oldValue)
                    }),
                100
            ),
            bus.register(
                OnHealEvent,
                event =>
                    report.add(CombatReportEventType.Heal, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId,
                        Value: event.value
                    }),
                100
            ),
            bus.register(
                OnDamageEvent,
                event =>
                    report.add(CombatReportEventType.Damage, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId,
                        DamageSource: event.damageSource,
                        DamageType: event.damageType,
                        DotType: event.dotType,
                        Critical: event.critical,
                        Value: event.value
                    }),
                100
            ),
            bus.register(
                OnDodgeEvent,
                event =>
                    report.add(CombatReportEventType.Damage, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId,
                        Missed: true
                    }),
                100
            ),
            bus.register(
                OnUnitDeadEvent,
                event =>
                    report.add(CombatReportEventType.UnitDied, {
                        ...event.action,
                        SourceUnitId: event.generatorId,
                        TargetUnitId: event.targetId
                    }),
                100
            ),
            bus.register(
                OnBubbleTipsEvent,
                event =>
                    report.add(CombatReportEventType.Tips, {
                        ...event.action,
                        TargetUnitId: event.targetId,
                        TipsType: event.tipsType
                    }),
                100
            ),
            bus.register(OnCombatPreparedEvent, () => {
                for (const unit of this.context.units) report.addPosition(unit)
            }),
            bus.register(OnCombatStartedEvent, () =>
                report.add(CombatReportEventType.CombatStarted, {
                    Message: 'DungeonId=' + report.dungeonId + ', Seed=' + report.seed
                })
            ),
            bus.register(OnCombatWaveStartedEvent, event =>
                report.add(CombatReportEventType.WaveStarted, {
                    Value: event.wave,
                    Message: 'WaveTemplateId=' + event.waveTemplateId
                })
            ),
            bus.register(OnCombatFinishedEvent, ({result}) => {
                const bool = (value: boolean) => (value ? 'True' : 'False')
                report.add(CombatReportEventType.CombatFinished, {
                    Message:
                        'PlayerWon=' +
                        bool(result.PlayerWon) +
                        ', FinishReason=' +
                        CombatFinishReason[result.FinishReason] +
                        ', Timeout=' +
                        bool(result.Timeout)
                })
            }),
            bus.register(OnUnitPositionSampledEvent, event => report.addPosition(event.unit)),
            bus.register(OnUnitStateChangedEvent, event =>
                report.add(CombatReportEventType.StateChanged, {
                    ActionId: action.currentActionId,
                    SkillId: action.currentSkillId,
                    SourceUnitId: event.unitId,
                    State: event.state,
                    Message: UnitState[event.state]
                })
            ),
            bus.register(OnSkillCastEvent, event =>
                report.add(CombatReportEventType.SkillCast, {
                    ActionId: event.actionId,
                    SourceUnitId: event.generatorId,
                    TargetUnitId: event.targetId,
                    SkillId: event.skillId,
                    Position: event.position,
                    TargetPosition: event.targetPosition,
                    Duration: event.duration,
                    Interval: event.interval,
                    AnimationType: event.animationType,
                    AnimationVariant: event.animationVariant
                })
            ),
            bus.register(OnSkillReleasedEvent, event =>
                report.add(CombatReportEventType.SkillReleased, {
                    ActionId: event.actionId,
                    SourceUnitId: event.generatorId,
                    TargetUnitId: event.targetId,
                    SkillId: event.skillId,
                    Duration: event.duration
                })
            ),
            bus.register(OnSkillInterruptedEvent, event =>
                report.add(CombatReportEventType.SkillInterrupted, {
                    ActionId: event.actionId,
                    SourceUnitId: event.generatorId,
                    SkillId: event.skillId,
                    InterruptReason: event.reason,
                    SkillState: event.skillState
                })
            )
        )
    }

    /**
     * 战报按事件记录, 无需定时轮询.
     */
    override tick() {}

    /**
     * 解除本场战报监听.
     */
    override destroy() {
        for (const unsubscribe of this.subscriptions.splice(0)) unsubscribe()
    }
}

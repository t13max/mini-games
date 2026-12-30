import {
    OnUnitAddedEvent,
    OnCombatEntryEvent,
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
    OnCombatStartedEvent,
    OnCombatWaveStartedEvent,
    OnCombatFinishedEvent,
    OnUnitStateChangedEvent,
    OnSkillCastEvent,
    OnSkillReleasedEvent,
    OnSkillInterruptedEvent
} from '../event/Events.ts'
import type {CombatContext} from '../CombatContext.ts'
import type {CombatReportEntryInfo, CombatReportUnitInfo} from '../../contracts/CombatReportContracts.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'
import {CombatFinishReason} from '../rule/CombatRuleTypes.ts'
import {UnitState} from '../unit/ai/UnitState.ts'
import {CombatReportEventType} from '../report/CombatReportEventType.ts'

const origin = {X: 0, Y: 0, Z: 0}
const empty = {
    Sequence: 0,
    Tick: 0,
    Time: 0,
    EventType: 0,
    ActionId: 0,
    SourceUnitId: 0,
    TargetUnitId: 0,
    SkillId: 0,
    ImpactId: 0,
    BuffId: 0,
    ProjectileId: 0,
    ProjectileTemplateId: 0,
    Position: origin,
    TargetPosition: origin,
    Duration: 0,
    Interval: 0,
    AnimationType: 0,
    AnimationVariant: 0,
    InterruptReason: 0,
    SkillState: 0,
    AttributeKey: 0,
    DamageType: 0,
    DamageSource: 0,
    DotType: 0,
    Critical: false,
    Missed: false,
    State: 0,
    TipsType: 0,
    Value: 0,
    OldValue: 0,
    NewValue: 0,
    Message: ''
}

/**
 * 复制入场数据, 避免表现引用可变单位.
 */
export function createUnitInfo(unit: Fighter, isSummon = false): CombatReportUnitInfo {
    return {
        UnitId: unit.id,
        UnitTemplateId: unit.template.Id,
        Name: unit.template.Name,
        FactionId: unit.faction,
        CampIndex: unit.campIndex,
        IsSummon: isSummon,
        HasUltimate: !!unit.ultimate,

        InitialPosition: {...unit.pos},
        InitialHp: unit.hp,
        InitialHpLimit: unit.maxHp,
        Model: unit.template.Model,
        LeftHandModel: unit.template.LeftHandModel,
        RightHandModel: unit.template.RightHandModel,
        CombatStyle: unit.template.CombatStyle,
        RigSize: unit.template.RigSize
    }
}

/**
 * 将内部事件投影为不可回写逻辑的时间轴通知. 不保存历史.
 */
export function bindCombatNotifications(context: CombatContext) {
    const {combatEventBus: bus, action} = context
    function add(EventType: CombatReportEventType, data: Partial<CombatReportEntryInfo>) {
        const entry = {
            ...empty,
            ...data,
            EventType,
            Sequence: ++context.eventSequence,
            Tick: context.tickCount,
            Time: context.currentTime
        }
        bus.on(new OnCombatEntryEvent(entry))
    }

    bus.register(
        OnUnitAddedEvent,
        event => {
            if (!event.spawned) return
            const unit = event.unit
            add(CombatReportEventType.UnitSpawned, {
                ...event.action,
                SourceUnitId: unit.id,
                TargetUnitId: unit.id,
                Position: {...unit.pos}
            })
        },
        100
    )
    bus.register(
        OnActionEvent,
        event => add(CombatReportEventType.Action, {...event.action, SourceUnitId: event.generatorId}),
        100
    )
    bus.register(
        OnImpactExecutedEvent,
        event =>
            add(CombatReportEventType.Impact, {
                ...event.action,
                SourceUnitId: event.generatorId,
                TargetUnitId: event.targetId,
                ImpactId: event.impactId
            }),
        100
    )
    bus.register(
        OnBuffHookEvent,
        event =>
            add(CombatReportEventType.BuffAdded, {
                ...event.action,
                SourceUnitId: event.generatorId,
                TargetUnitId: event.targetId,
                BuffId: event.buffId
            }),
        100
    )
    bus.register(
        OnDisposedBuffEvent,
        event =>
            add(CombatReportEventType.BuffRemoved, {
                ...event.action,
                SourceUnitId: event.generatorId,
                TargetUnitId: event.targetId,
                BuffId: event.buffId,
                Message: event.reason
            }),
        100
    )
    bus.register(
        OnUnitRespawnEvent,
        event => add(CombatReportEventType.UnitRespawned, {...event.action, TargetUnitId: event.targetId}),
        100
    )
    bus.register(
        OnProjectileLaunchedEvent,
        event =>
            add(CombatReportEventType.ProjectileLaunched, {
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
    )
    bus.register(
        OnProjectileHitEvent,
        event =>
            add(CombatReportEventType.ProjectileHit, {
                ...event.action,
                SourceUnitId: event.generatorId,
                TargetUnitId: event.targetId,
                ProjectileId: event.projectileId,
                ProjectileTemplateId: event.projectileTemplateId,
                Position: event.position,
                TargetPosition: event.targetPosition
            }),
        100
    )
    bus.register(
        OnAttributeUpdateEvent,
        event =>
            add(CombatReportEventType.AttributeChanged, {
                ...event.action,
                SourceUnitId: event.generatorId,
                TargetUnitId: event.targetId,
                AttributeKey: event.attrKey,
                OldValue: event.oldValue,
                NewValue: event.newValue,
                Value: Math.fround(event.newValue - event.oldValue)
            }),
        100
    )
    bus.register(
        OnHealEvent,
        event =>
            add(CombatReportEventType.Heal, {
                ...event.action,
                SourceUnitId: event.generatorId,
                TargetUnitId: event.targetId,
                Value: event.value
            }),
        100
    )
    bus.register(
        OnDamageEvent,
        event =>
            add(CombatReportEventType.Damage, {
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
    )
    bus.register(
        OnDodgeEvent,
        event =>
            add(CombatReportEventType.Damage, {
                ...event.action,
                SourceUnitId: event.generatorId,
                TargetUnitId: event.targetId,
                Missed: true
            }),
        100
    )
    bus.register(
        OnUnitDeadEvent,
        event =>
            add(CombatReportEventType.UnitDied, {
                ...event.action,
                SourceUnitId: event.generatorId,
                TargetUnitId: event.targetId
            }),
        100
    )
    bus.register(
        OnBubbleTipsEvent,
        event =>
            add(CombatReportEventType.Tips, {
                ...event.action,
                TargetUnitId: event.targetId,
                TipsType: event.tipsType
            }),
        100
    )
    bus.register(OnCombatStartedEvent, () =>
        add(CombatReportEventType.CombatStarted, {
            Message: 'DungeonId=' + context.dungeonId + ', Seed=' + context.seed
        })
    )
    bus.register(OnCombatWaveStartedEvent, event =>
        add(CombatReportEventType.WaveStarted, {
            Value: event.wave,
            Message: 'WaveTemplateId=' + event.waveTemplateId
        })
    )
    bus.register(OnCombatFinishedEvent, ({result}) => {
        const bool = (value: boolean) => (value ? 'True' : 'False')
        add(CombatReportEventType.CombatFinished, {
            Message:
                'PlayerWon=' +
                bool(result.PlayerWon) +
                ', FinishReason=' +
                CombatFinishReason[result.FinishReason] +
                ', Timeout=' +
                bool(result.Timeout)
        })
    })

    bus.register(OnUnitStateChangedEvent, event =>
        add(CombatReportEventType.StateChanged, {
            ActionId: action.currentActionId,
            SkillId: action.currentSkillId,
            SourceUnitId: event.unitId,
            State: event.state,
            Message: UnitState[event.state]
        })
    )
    bus.register(OnSkillCastEvent, event =>
        add(CombatReportEventType.SkillCast, {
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
    )
    bus.register(OnSkillReleasedEvent, event =>
        add(CombatReportEventType.SkillReleased, {
            ActionId: event.actionId,
            SourceUnitId: event.generatorId,
            TargetUnitId: event.targetId,
            SkillId: event.skillId,
            Duration: event.duration
        })
    )
    bus.register(OnSkillInterruptedEvent, event =>
        add(CombatReportEventType.SkillInterrupted, {
            ActionId: event.actionId,
            SourceUnitId: event.generatorId,
            SkillId: event.skillId,
            InterruptReason: event.reason,
            SkillState: event.skillState
        })
    )
}

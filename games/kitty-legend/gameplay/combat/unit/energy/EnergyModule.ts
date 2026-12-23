import {OnSkillExecutedEvent, OnDamageEvent, OnDodgeEvent} from '../../event/Events.ts'
import {UnitModuleBase} from '../UnitModuleBase.ts'
import {AttrKey} from '../attr/AttrKey.ts'
import {SkillType} from '../skill/SkillType.ts'
import {DamageSource} from '../../damage/Enums.ts'
import type {CombatAction} from '../../event/Events.ts'

/**
 * 根据战斗事件统一处理单位的被动能量增长.
 */
export class EnergyModule extends UnitModuleBase {
    private readonly subscriptions: (() => void)[] = []

    /**
     * 注册能量增长事件. 受击回能在先天被动后, 免死结算前处理.
     */
    override initialize() {
        const bus = this.context.combatEventBus
        this.subscriptions.push(
            bus.register(OnSkillExecutedEvent, event => {
                if (event.generatorId === this.owner.id && event.skillType === SkillType.Common)
                    this.gain(AttrKey.AttackEnergy, event.action)
            }),
            bus.register(
                OnDamageEvent,
                event => {
                    if (event.damageSource === DamageSource.Attack && event.targetId === this.owner.id)
                        this.gain(AttrKey.HitEnergy, event.action)
                },
                -1
            ),
            bus.register(
                OnDodgeEvent,
                event => {
                    if (event.targetId === this.owner.id) this.gain(AttrKey.DodgeEnergy, event.action)
                },
                -1
            )
        )
    }

    private gain(key: AttrKey, action: CombatAction) {
        this.addEnergy(this.owner.attributes.get(key) ?? 0, action)
    }

    /**
     * 增加单位怒气.
     */
    addEnergy(value: number, action: CombatAction) {
        this.context.roster.attrs(this.owner.id).addEnergy(value, action)
    }

    /**
     * 能量模块没有逐 Tick 行为.
     */
    override tick() {}

    /**
     * 注销能量增长事件.
     */
    override destroy() {
        for (const off of this.subscriptions.splice(0)) off()
    }
}

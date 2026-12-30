import type {CombatAction} from '../../event/Events.ts'
import {AttrKey} from '../attr/AttrKey.ts'
import {Constants} from '../../Constants.ts'
import type {CombatContext} from '../../CombatContext.ts'
import type {Fighter} from '../../scenario/CombatScenario.ts'
import type {Buff, BuffService} from '../buff/BuffService.ts'
import type {ProjectileModule} from '../../projectile/ProjectileModule.ts'
import type {ZoneModule} from '../../zone/ZoneModule.ts'
import type {SummonModule} from '../../summon/SummonModule.ts'
import type {DamageModule} from '../../damage/DamageModule.ts'
import type {DamageResult} from '../../damage/DamageResult.ts'
import type {ConditionEvent} from '../buff/condition/ConditionEvent.ts'
import type {ImpactTemplate} from '../../../template/Templates.ts'
import type {IImpact} from './IImpact.ts'
import type {DamageMode, DamageType, DotType} from '../../damage/Enums.ts'

/**
 * 当前行动可调用的战斗模块和结算方法. 事件嵌套时每次施放独立持有.
 */
export interface ImpactExecution {
    /**
     * 战斗上下文.
     */
    readonly context: CombatContext

    /**
     * 当前行动.
     */
    readonly action: CombatAction

    /**
     * 施放单位.
     */
    readonly unit: Fighter

    /**
     * 本组效果开始前施放者的生命上限.
     */
    readonly initialMaxHp: number

    /**
     * 原始目标.
     */
    readonly enemy: Fighter

    /**
     * 实际目标列表.
     */
    readonly targets: Fighter[]

    /**
     * 出生时的被动效果.
     */
    readonly passive: boolean

    /**
     * 增益模块.
     */
    readonly buffs: BuffService

    /**
     * 伤害模块.
     */
    readonly damageModule: DamageModule

    /**
     * 区域模块.
     */
    readonly zones: ZoneModule

    /**
     * 召唤模块.
     */
    readonly summons: SummonModule

    /**
     * 投射物模块.
     */
    readonly projectiles: ProjectileModule

    /**
     * 修改能量.
     */
    energy(target: Fighter, amount?: number): void

    /**
     * 发布属性变化.
     */
    attribute(target: Fighter, key: AttrKey, oldValue: number, newValue: number): void

    /**
     * 挂载增益.
     */
    attach(owner: Fighter, target: Fighter, buff: Buff, action: CombatAction, beforeEnergy?: boolean): void

    /**
     * 结算治疗.
     */
    heal(unit: Fighter, target: Fighter, action: CombatAction, amount: number): void

    /**
     * 结算闪避.
     */
    dodge(unit: Fighter, target: Fighter, action: CombatAction): void

    /**
     * 结算伤害.
     */
    dealDamage(
        unit: Fighter,
        target: Fighter,
        action: CombatAction,
        base: number,
        damageType: DamageType,
        dotType: DotType,
        mode?: DamageMode,
        result?: DamageResult
    ): void

    /**
     * 分发单位事件.
     */
    trigger(unit: Fighter, event: ConditionEvent, target: Fighter, action: CombatAction, value?: number): void
}

/**
 * 技能效果基类. 保存本次执行的施放者, 选敌结果和模板.
 */
export abstract class ImpactBase implements IImpact {
    /**
     * 作用目标编号.
     */
    readonly targetIds: readonly number[]

    constructor(protected readonly execution: ImpactExecution, readonly template: ImpactTemplate) {
        this.targetIds = execution.targets.map(target => target.id)
    }

    /**
     * 本场战斗上下文.
     */
    get context() {
        return this.execution.context
    }

    /**
     * 来源技能编号.
     */
    get skillId() {
        return this.execution.action.SkillId
    }

    /**
     * 技能效果类型.
     */
    get impactType() {
        return this.template.Impact
    }

    /**
     * 效果发起者编号.
     */
    get generatorId() {
        return this.execution.unit.id
    }

    /**
     * 计算概率.
     */
    probability() {
        return (
            this.template.Probability === 0 || this.context.random.next(Constants.MAX_RATE) < this.template.Probability
        )
    }

    /**
     * 读取最终属性. 当前生命和能量由单位单独维护.
     */
    protected attributeOf(unit: Fighter, key: AttrKey) {
        if (key === AttrKey.Hp) return unit.hp
        if (key === AttrKey.HpLimit) return unit.maxHp
        if (key === AttrKey.Energy) return unit.energy
        return unit.attributes.get(key) ?? 0
    }

    /**
     * 子类执行具体技能效果.
     */
    abstract execute(): void
}

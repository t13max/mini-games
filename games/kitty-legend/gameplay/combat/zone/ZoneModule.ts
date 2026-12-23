import {ZoneTargetMode} from '../Enums.ts'
import {CombatModuleBase} from '../CombatModuleBase.ts'
import type {Position} from '../math/CombatVector3.ts'
import {CombatRelationType} from '../rule/CombatRuleTypes.ts'
import type {Fighter} from '../scenario/CombatScenario.ts'
import {ZoneInfo} from './ZoneInfo.ts'

/**
 * 管理固定位置的周期领域.
 */
export class ZoneModule extends CombatModuleBase {
    private readonly zones = new Set<ZoneInfo>()

    constructor(private readonly apply: (zone: ZoneInfo, generator: Fighter, targets: Fighter[]) => void) {
        super()
    }

    /**
     * 在固定位置创建周期领域.
     */
    addZone(
        generatorId: number,
        impactId: number,
        center: Position,
        radius: number,
        duration: number,
        interval: number,
        targetMode: ZoneTargetMode
    ) {
        const action = this.context.action
        this.zones.add(
            new ZoneInfo(
                generatorId,
                impactId,
                {...center},
                radius,
                duration,
                interval,
                targetMode,
                action.currentActionId,
                action.currentSkillId
            )
        )
    }

    /**
     * 先执行到期的效果, 再移除持续时间结束的领域.
     */
    override tick(deltaTime: number) {
        for (const zone of [...this.zones]) {
            zone.remaining = Math.fround(zone.remaining - deltaTime)
            zone.timer = Math.fround(zone.timer - deltaTime)
            if (zone.timer <= 0) {
                zone.timer = Math.fround(zone.timer + zone.interval)
                this.execute(zone)
            }
            if (zone.remaining <= 0) this.zones.delete(zone)
        }
    }

    private execute(zone: ZoneInfo) {
        const generator = this.context.getUnit(zone.generatorId)
        if (!generator || !this.context.tables.ImpactTemplate.some(template => template.Id === zone.impactId)) return
        const find = (relation: CombatRelationType) =>
            this.context.roster.findUnitsInRange(zone.center, zone.radius, generator.faction, relation)
        const targets = new Set<Fighter>()
        if (zone.targetMode === ZoneTargetMode.Enemy || zone.targetMode === ZoneTargetMode.Both)
            for (const unit of find(CombatRelationType.Enemy)) targets.add(unit)
        if (zone.targetMode === ZoneTargetMode.Ally || zone.targetMode === ZoneTargetMode.Both)
            for (const unit of find(CombatRelationType.Ally)) targets.add(unit)
        if (targets.size)
            this.apply(
                zone,
                generator,
                [...targets].sort((a, b) => a.id - b.id)
            )
    }

    /**
     * 清空全部领域.
     */
    override destroy() {
        this.zones.clear()
    }
}

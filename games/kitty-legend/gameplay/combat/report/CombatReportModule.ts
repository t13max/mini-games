import {
    OnUnitAddedEvent,
    OnCombatPreparedEvent,
    OnCombatEntryEvent,
    OnUnitPositionSampledEvent
} from '../event/Events.ts'
import {CombatModuleBase} from '../CombatModuleBase.ts'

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
        const {combatEventBus: bus, report} = this.context
        this.subscriptions.push(
            bus.register(
                OnUnitAddedEvent,
                event => {
                    report.registerUnit(event.unit, event.isSummon)
                    if (event.spawned) report.addPosition(event.unit)
                },
                100
            ),
            bus.register(OnCombatPreparedEvent, () => {
                for (const unit of this.context.units) report.addPosition(unit)
            }),
            bus.register(OnUnitPositionSampledEvent, event => report.addPosition(event.unit)),
            bus.register(OnCombatEntryEvent, event => report.add(event.entry), 100)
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

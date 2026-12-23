/**
 * 被动效果触发时的事件数据.
 */
export class TriggerContext {
    /**
     * 空触发上下文.
     */
    static readonly empty = new TriggerContext()

    /**
     * 事件发起单位编号.
     */
    readonly generatorId: number = 0

    /**
     * 事件相关目标编号.
     */
    readonly targetIds: readonly number[] = []

    /**
     * 事件主数值.
     */
    readonly value: number = 0

    /**
     * 事件辅助数值.
     */
    readonly secondaryValue: number = 0

    /**
     * 事件所属技能编号.
     */
    readonly skillId: number = 0

    /**
     * 事件所属技能类型.
     */
    readonly skillType: number = 0

    /**
     * 事件伤害来源.
     */
    readonly damageSource: number = 0

    /**
     * 事件伤害类型.
     */
    readonly damageType: number = 0

    /**
     * 事件计数.
     */
    readonly count: number = 0

    constructor(data: Partial<TriggerContext> = {}) {
        Object.assign(this, data)
    }
}

/**
 * 管理被动效果的嵌套触发上下文.
 */
export class CombatTriggerContext {
    private active = TriggerContext.empty

    /**
     * 当前同步事件的触发信息.
     */
    get current() {
        return this.active
    }

    /**
     * 进入触发上下文并在执行结束时恢复上层事件.
     */
    begin<T>(triggerContext: TriggerContext, execute: () => T): T {
        const previous = this.active
        this.active = triggerContext
        try {
            return execute()
        } finally {
            this.active = previous
        }
    }
}

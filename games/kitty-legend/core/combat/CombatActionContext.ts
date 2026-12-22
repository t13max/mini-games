/**
 * 维护同步战斗事件当前所属的行动和技能.
 */
export class CombatActionContext {
    private nextActionId = 0

    private depth = 0

    /**
     * 独立测试的准备事件也有同步上下文, 其行动编号为 0.
     */
    get active() {
        return this.depth > 0
    }

    private actionId = 0

    private skillId = 0

    /**
     * 当前同步事件所属的行动 ID.
     */
    get currentActionId() {
        return this.actionId
    }

    /**
     * 当前同步事件所属的技能模板 ID.
     */
    get currentSkillId() {
        return this.skillId
    }

    /**
     * 生成本场战斗内唯一的行动 ID.
     */
    nextId() {
        return ++this.nextActionId
    }

    /**
     * 在指定行动中执行同步逻辑, 结束时恢复上一层上下文.
     */
    begin<T>(actionId: number, skillId: number, execute: () => T): T {
        const previousActionId = this.actionId
        const previousSkillId = this.skillId
        this.depth++
        this.actionId = actionId
        this.skillId = skillId
        try {
            return execute()
        } finally {
            this.depth--
            this.actionId = previousActionId
            this.skillId = previousSkillId
        }
    }

    /**
     * 仅在当前没有行动上下文时继承指定行动.
     */
    inherit<T>(actionId: number, skillId: number, execute: () => T): T {
        return this.actionId || !actionId ? execute() : this.begin(actionId, skillId, execute)
    }
}

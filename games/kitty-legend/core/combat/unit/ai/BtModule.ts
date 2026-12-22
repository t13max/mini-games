import {UnitModuleBase} from '../UnitModuleBase.ts'
import type {BtNode} from '../../../bt/BtNode.ts'
import {CombatBtContext} from './CombatBtContext.ts'
import {BtFactory} from './BtFactory.ts'

/**
 * 通过行为树为战斗单位持续生成行动决策.
 */
export class BtModule extends UnitModuleBase {
    private tree?: BtNode<CombatBtContext>

    private state?: CombatBtContext

    /**
     * 当前行为树根节点.
     */
    get root() {
        if (!this.tree) throw Error('行为树尚未初始化')
        return this.tree
    }

    /**
     * 每个单位独有的行为树上下文.
     */
    get decision() {
        if (!this.state) throw Error('行为树尚未初始化')
        return this.state
    }

    /**
     * 单位挂载后按自身职责和本场玩法构造行为树.
     */
    override initialize() {
        this.state = new CombatBtContext(this.owner, this.context.roster)
        this.tree = BtFactory.create(this.owner.aiProfile, this.context.rules.modeType)
    }

    /**
     * 推进一次行为树决策, 返回本帧是否已提交战斗意图.
     */
    override tick(_deltaTime: number) {
        if (!this.owner.hp) return false
        const decision = this.decision
        decision.tick = this.context.tickCount
        decision.requested = false
        this.root.tick(decision)
        return decision.requested
    }

    /**
     * 释放节点状态和单位独立的黑板.
     */
    override destroy() {
        this.tree = undefined
        this.state = undefined
    }
}

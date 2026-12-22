import {BtNode} from '../../../bt/BtNode.ts'
import {BtStatus} from '../../../bt/BtStatus.ts'
import {Selector} from '../../../bt/Selector.ts'
import {Sequence} from '../../../bt/Sequence.ts'
import {CombatAiProfileType, CombatModeType} from '../../rule/CombatRuleTypes.ts'
import type {CombatBtContext} from './CombatBtContext.ts'

/**
 * 创建不同玩法使用的单位行为树.
 */
export class BtFactory {
    /**
     * 根据单位职责和玩法创建行为树.
     */
    static create(aiProfile: CombatAiProfileType, modeType: CombatModeType): BtNode<CombatBtContext> {
        switch (aiProfile) {
            case CombatAiProfileType.Tower:
                return this.createStationaryCombatTree()
            case CombatAiProfileType.LaneMonster:
                return this.createLaneMonsterTree()
            case CombatAiProfileType.SurvivalMonster:
                return this.createSurvivalMonsterTree()
            case CombatAiProfileType.BattleRoyaleAgent:
                return this.createBattleRoyaleTree()
            case CombatAiProfileType.Boss:
                return this.createBossTree()
            case CombatAiProfileType.Follower:
                return this.createFollowerTree()
            default:
                return this.createModeDefaultTree(modeType)
        }
    }

    private static createModeDefaultTree(modeType: CombatModeType) {
        return modeType === CombatModeType.BattleRoyale
            ? this.createBattleRoyaleTree()
            : this.createAutomaticCombatTree()
    }

    private static createFollowerTree() {
        return this.createAutomaticCombatTree()
    }

    private static createLaneMonsterTree() {
        return this.createAutomaticCombatTree()
    }

    private static createSurvivalMonsterTree() {
        return this.createAutomaticCombatTree()
    }

    private static createBattleRoyaleTree() {
        return this.createAutomaticCombatTree()
    }

    private static createBossTree() {
        return this.createAutomaticCombatTree()
    }

    private static createStationaryCombatTree() {
        return new Selector(
            new Sequence(BtNode.cond(this.hasTargetInRange), BtNode.act(this.executeCombat)),
            BtNode.act(this.acquireTargetInRange)
        )
    }

    private static createAutomaticCombatTree() {
        return new Selector(
            new Sequence(BtNode.cond(this.hasTarget), BtNode.act(this.executeCombat)),
            BtNode.act(this.acquireTarget)
        )
    }

    private static hasTarget(context: CombatBtContext) {
        return !!context.target?.hp
    }

    private static hasTargetInRange(context: CombatBtContext) {
        return context.inRange()
    }

    private static acquireTarget(context: CombatBtContext) {
        return context.acquireTarget(false)
    }

    private static acquireTargetInRange(context: CombatBtContext) {
        return context.acquireTarget(true)
    }

    private static executeCombat(context: CombatBtContext) {
        return context.requestCombatIntent() ? BtStatus.Running : BtStatus.Failure
    }
}

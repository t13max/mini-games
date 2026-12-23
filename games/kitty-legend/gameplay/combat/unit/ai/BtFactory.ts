import {BtNode} from '../../../../framework/bt/BtNode.ts'
import {BtStatus} from '../../../../framework/bt/BtStatus.ts'
import {Selector} from '../../../../framework/bt/Selector.ts'
import {Sequence} from '../../../../framework/bt/Sequence.ts'
import {UnitAiType} from '../../rule/CombatRuleTypes.ts'
import type {CombatBtContext} from './CombatBtContext.ts'

/**
 * 根据单位职责创建行为树.
 */
export function create(aiType: UnitAiType): BtNode<CombatBtContext> {
    return aiType === UnitAiType.Tower ? createStationaryCombatTree() : createAutomaticCombatTree()
}

function createStationaryCombatTree() {
    return new Selector(
        new Sequence(BtNode.cond(hasTargetInRange), BtNode.act(executeCombat)),
        BtNode.act(acquireTargetInRange)
    )
}

function createAutomaticCombatTree() {
    return new Selector(new Sequence(BtNode.cond(hasTarget), BtNode.act(executeCombat)), BtNode.act(acquireTarget))
}

function hasTarget(context: CombatBtContext) {
    return !!context.target?.hp
}

function hasTargetInRange(context: CombatBtContext) {
    return context.inRange()
}

function acquireTarget(context: CombatBtContext) {
    return context.acquireTarget(false)
}

function acquireTargetInRange(context: CombatBtContext) {
    return context.acquireTarget(true)
}

function executeCombat(context: CombatBtContext) {
    return context.requestCombatIntent() ? BtStatus.Running : BtStatus.Failure
}

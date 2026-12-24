import type {CombatContext} from '../combat/CombatContext.ts'
import {TryEventBase, type IOnEvent} from '../../framework/event/IEvent.ts'
import type {RewardInfo} from '../contracts/RewardContracts.ts'

/**
 * 领取开局角色前, 允许规则取消本次选择.
 */
export class TrySelectStarterEvent extends TryEventBase {
    constructor(readonly templateId: number) {
        super()
    }
}

/**
 * 存档数据发生变化事件.
 */
export class OnSaveDataChangedEvent implements IOnEvent {
    constructor(readonly name: string) {}
}

/**
 * 奖励已经发放事件.
 */
export class OnRewardReceivedEvent implements IOnEvent, RewardInfo {
    /**
     * 本次发放的奖励.
     */
    constructor(readonly reward: RewardInfo) {}

    /**
     * 奖励模板编号.
     */
    get rewardId() {
        return this.reward.rewardId
    }

    /**
     * 奖励内容明细.
     */
    get entries() {
        return this.reward.entries
    }
}

/**
 * 开局角色与奖励已提交.
 */
export class OnStarterSelectedEvent implements IOnEvent {
    constructor(readonly templateId: number, readonly unitId: number) {}
}

/**
 * 内部规则绑定后, 单位初始化前通知扩展订阅本场事件.
 */
export class OnCombatCreatedEvent implements IOnEvent {
    constructor(readonly context: CombatContext) {}
}

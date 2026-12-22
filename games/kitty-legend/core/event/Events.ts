import {TryEventBase, type IOnEvent} from './IEvent.ts'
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
 * 材质包切换后, 缓存已经清空.
 */
export class OnTexturePackChangedEvent implements IOnEvent {
    /**
     * 资源切换完成后发出通知.
     */
    readonly phase = 'on'
}

/**
 * 存档数据发生变化事件.
 */
export class OnSaveDataChangedEvent implements IOnEvent {
    /**
     * 保存成功后通知.
     */
    readonly phase = 'on'

    constructor(readonly name: string) {}
}

/**
 * 奖励已经发放事件.
 */
export class OnRewardReceivedEvent implements IOnEvent, RewardInfo {
    /**
     * 奖励提交后通知.
     */
    readonly phase = 'on'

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
    /**
     * 存档提交后通知.
     */
    readonly phase = 'on'

    constructor(readonly templateId: number, readonly unitId: number) {}
}

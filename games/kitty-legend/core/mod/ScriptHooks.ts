import type * as Events from '../event/Events.ts'

/**
 * 脚本协议中的稳定事件名. 内部派发直接使用事件类.
 */
export const SCRIPT_EVENT = {
    /**
     * 存档已更新.
     */
    OnSaveDataChanged: 'onSaveDataChanged',
    /**
     * 开局角色已领取.
     */
    OnStarterSelected: 'onStarterSelected',
    /**
     * 奖励已发放.
     */
    OnRewardReceived: 'onRewardReceived',
    /**
     * 尝试选择开局角色.
     */
    TrySelectStarter: 'trySelectStarter'
} as const

type GameEvents = {
    [K in keyof typeof Events as K extends `${infer Name}Event` ? Uncapitalize<Name> : never]: InstanceType<
        (typeof Events)[K]
    >
}

/**
 * 脚本只可读取显式授权的事件和标量字段.
 */
export const SCRIPT_FIELDS = {
    [SCRIPT_EVENT.OnSaveDataChanged]: ['name'],
    [SCRIPT_EVENT.OnStarterSelected]: ['templateId', 'unitId'],
    [SCRIPT_EVENT.OnRewardReceived]: ['rewardId'],
    [SCRIPT_EVENT.TrySelectStarter]: ['templateId']
} as const satisfies {[K in keyof GameEvents]?: readonly (keyof GameEvents[K])[]}

/**
 * 外部脚本允许监听的事件.
 */
export type ScriptHook = keyof typeof SCRIPT_FIELDS

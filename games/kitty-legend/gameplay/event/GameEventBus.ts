import {EventManager} from '../../framework/event/EventManager.ts'
import type * as Events from './Events.ts'

/**
 * 游戏事件总线. 切换存档时保留订阅, 关闭游戏时清理.
 */
export class GameEventBus extends EventManager<InstanceType<(typeof Events)[keyof typeof Events]>> {
    private static readonly instance = new GameEventBus()

    /**
     * 全局游戏事件共用一个实例, 战斗总线则按场次创建.
     */
    static inst() {
        return this.instance
    }

    /**
     * 游戏启动时无需预注册事件.
     */
    initialize() {}
}

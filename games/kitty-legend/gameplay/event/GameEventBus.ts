import {EventManager} from '../../framework/event/EventManager.ts'
import type * as Events from './Events.ts'

/**
 * 游戏事件总线. 切换存档时保留订阅, 关闭游戏时清理.
 */
export class GameEventBus extends EventManager<InstanceType<(typeof Events)[keyof typeof Events]>> {}

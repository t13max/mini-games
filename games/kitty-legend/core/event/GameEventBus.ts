import {EventManager} from './EventManager.ts'
import type * as Events from './Events.ts'

/**
 * 当前游戏会话使用的事件总线. 订阅只在本会话内有效.
 */
export class GameEventBus extends EventManager<InstanceType<(typeof Events)[keyof typeof Events]>> {}

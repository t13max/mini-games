import {EventManager} from '../../../framework/event/EventManager.ts'
import type * as Events from './Events.ts'

/**
 * 每个事件名对应一个独立的强类型消息.
 */
export type CombatEvents = {[K in keyof typeof Events]: InstanceType<(typeof Events)[K]>}

/**
 * 每场战斗独占的事件总线, 复用优先级和分发快照规则.
 */
export class CombatEventBus extends EventManager<CombatEvents[keyof CombatEvents]> {}

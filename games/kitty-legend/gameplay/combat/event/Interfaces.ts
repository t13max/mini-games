import {TryEventBase, type IOnEvent} from '../../../framework/event/IEvent.ts'

/**
 * 战斗内已提交的通知.
 */
export interface IOnCombatEvent extends IOnEvent {}

/**
 * 支持取消的战斗事件.
 */
export abstract class TryCombatEvent extends TryEventBase {}

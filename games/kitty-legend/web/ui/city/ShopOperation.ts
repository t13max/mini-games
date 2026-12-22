import type {GameSession} from '../../../core/GameSession.ts'
import type {Result} from '../../../core/service/Result.ts'

/**
 * 由存档面板统一执行和持久化的商店操作.
 */
export type ShopOperation = (session: GameSession) => Result<string>

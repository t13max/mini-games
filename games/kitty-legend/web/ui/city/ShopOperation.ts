import type {GameSession} from '../../../core/GameSession.ts'
import type {Result} from '../../../core/service/Result.ts'

/**
 * 由当前游戏会话执行和持久化的商店操作.
 */
export type ShopOperation = (session: GameSession) => Result<string>

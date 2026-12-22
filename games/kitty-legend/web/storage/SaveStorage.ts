import {transactionAsync} from './IndexedDbStorage.ts'
import {content} from '../mod/ModStorage.ts'
import {GameBootstrap} from '../../core/GameBootstrap.ts'
import type {GameSession} from '../../core/GameSession.ts'

/**
 * 在同一 IndexedDB 事务中读取最新存档和提交变更. 每种 Mod 顺序与版本使用独立槽位.
 */
export async function withSaveAsync<T>(name: string, action: (manager: GameSession) => T): Promise<T> {
    const {GameSession} = await import('../../core/GameSession.ts')
    const snapshot = content.value
    return transactionAsync(snapshot ? 'slots:' + snapshot.profile : 'slots', (value, save) => {
        const manager = new GameSession(
            {
                now: () => Math.floor(Date.now() / 1000),
                load: () => (value === undefined ? null : value),
                save
            },
            name,
            snapshot?.tables
        )
        const bootstrap = new GameBootstrap(manager, snapshot?.manifests)
        try {
            bootstrap.awake()
            return action(manager)
        } finally {
            bootstrap.onDestroy()
        }
    })
}

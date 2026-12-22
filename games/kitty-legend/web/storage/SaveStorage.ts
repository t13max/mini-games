import {transactionAsync} from './IndexedDbStorage.ts'
import {content} from '../mod/ModStorage.ts'
import {SaveManager} from '../../core/gameplay/save/SaveManager.ts'

/**
 * 在同一 IndexedDB 事务中读取最新存档和提交变更. 每种 Mod 顺序与版本使用独立槽位.
 */
export async function withSaveAsync<T>(name: string, action: () => T): Promise<T> {
    const snapshot = content.value
    return transactionAsync(snapshot ? 'slots:' + snapshot.profile : 'slots', (value, save) => {
        SaveManager.inst().open(
            {
                now: () => Math.floor(Date.now() / 1000),
                load: () => (value === undefined ? null : value),
                save
            },
            name
        )
        try {
            return action()
        } finally {
            // IndexedDB 的写入回调只在本次事务内有效.
            SaveManager.inst().releaseStorage()
        }
    })
}

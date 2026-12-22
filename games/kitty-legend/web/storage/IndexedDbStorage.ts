/**
 * 在同一次本地数据库事务中读写游戏数据.
 */
export function transactionAsync<T>(
    key: string,
    action: (stored: unknown, put: (value: unknown) => void) => T
): Promise<T> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('mini-games:kitty-legend', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('saves')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
            const db = request.result
            const transaction = db.transaction('saves', 'readwrite')
            const store = transaction.objectStore('saves')
            const read = store.get(key)
            let result: T
            transaction.oncomplete = () => {
                db.close()
                resolve(result)
            }
            transaction.onabort = () => {
                db.close()
                reject(transaction.error ?? Error('存档事务已取消'))
            }
            read.onsuccess = () => {
                try {
                    if (read.result === null) throw Error('存档内容为 null, 已保留原数据')
                    result = action(read.result, value => store.put(value, key))
                } catch (cause) {
                    transaction.abort()
                    reject(cause)
                }
            }
        }
    })
}

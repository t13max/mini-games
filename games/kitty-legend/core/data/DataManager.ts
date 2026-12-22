import {ServiceBase} from '../service/ServiceBase.ts'
import {createNew} from '../gameplay/save/SaveCodec.ts'
import {type SaveData} from './Datas.ts'
import type {GameTables} from '../template/GameTables.ts'

/**
 * 当前运行中的存档数据管理器. 随存档切换随机序列和实例编号.
 */
export class DataManager extends ServiceBase {
    private active?: SaveData

    private modified = false

    constructor(
        private readonly tables: GameTables,
        private readonly now: () => number
    ) {
        super()
    }

    /**
     * 当前激活的完整存档. 初次进入且尚未选档时为空.
     */
    get current() {
        return this.active
    }

    /**
     * 当前存档是否存在未保存修改.
     */
    get dirty() {
        return this.modified
    }

    /**
     * 关闭数据管理器.
     */
    override shutdown() {
        this.active = undefined
        this.modified = false
    }

    /**
     * 创建新的内存存档.
     */
    createNew(name: string, seed: number) {
        this.active = createNew(name, seed, this.now(), this.tables)
        this.modified = true
        return this.active
    }

    /**
     * 激活已经加载的存档.
     */
    setCurrent(saveData: SaveData) {
        this.active = saveData
        this.modified = false
    }

    /**
     * 隔离执行临时存档上的操作, 即使抛出异常也还原原存档和修改标志.
     */
    executeIsolated<T>(saveData: SaveData | undefined, action: () => T): T {
        const current = this.active
        const dirty = this.modified
        try {
            this.active = saveData
            this.modified = false
            return action()
        } finally {
            this.active = current
            this.modified = dirty
        }
    }

    /**
     * 标记当前存档已经修改.
     */
    markDirty(now = this.now()) {
        if (!this.active) throw Error('尚未加载存档')
        this.modified = true
        this.active.UpdateAt = now
    }

    /**
     * 标记当前存档已经保存.
     */
    markSaved() {
        this.modified = false
    }
}

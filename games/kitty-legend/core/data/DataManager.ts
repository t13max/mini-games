import {ServiceBase} from '../service/ServiceBase.ts'
import {type SaveData} from './Datas.ts'

/**
 * 当前运行中的存档数据管理器. 随存档切换随机序列和实例编号.
 */
export class DataManager extends ServiceBase {
    private active?: SaveData

    /**
     * 玩法执行前必须已经选档.
     */
    get save() {
        if (!this.active) throw Error('尚未加载存档')
        return this.active
    }

    /**
     * 当前激活的完整存档. 初次进入且尚未选档时为空.
     */
    get current() {
        return this.active
    }

    /**
     * 关闭数据管理器.
     */
    override shutdown() {
        this.active = undefined
    }

    /**
     * 激活已经加载的存档.
     */
    setCurrent(saveData: SaveData | undefined) {
        this.active = saveData
    }

    /**
     * 隔离执行临时存档上的操作, 即使抛出异常也恢复原存档.
     */
    executeIsolated<T>(saveData: SaveData, action: () => T): T {
        const current = this.active
        try {
            this.active = saveData
            return action()
        } finally {
            this.active = current
        }
    }
}

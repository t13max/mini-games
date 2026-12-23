import {ServiceBase} from '../../framework/service/ServiceBase.ts'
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
     * 生成新的存档内唯一实例编号. 回滚事务时同时放弃本次分配的序号.
     */
    nextInstanceId(save: SaveData) {
        if (save.NextInstanceId >= 0x7fffffff) throw new RangeError('实例编号超出范围')
        return save.NextInstanceId++
    }
}

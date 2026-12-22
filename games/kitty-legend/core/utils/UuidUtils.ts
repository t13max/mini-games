import type {SaveData} from '../data/Datas.ts'

/**
 * 提供随存档恢复的全局唯一整数 ID. 实例编号由单位, 装备和饰品共享.
 */
export class UuidUtils {
    /**
     * 生成新的全局唯一 ID. 回滚事务时同时放弃本次分配的序号.
     */
    static nextId(save: SaveData) {
        if (save.NextInstanceId >= 0x7fffffff) throw new RangeError('实例编号超出范围')
        return save.NextInstanceId++
    }
}

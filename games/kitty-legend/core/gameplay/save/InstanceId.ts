import type {SaveData} from '../../data/Datas.ts'

/**
 * 生成新的存档内唯一实例编号. 回滚事务时同时放弃本次分配的序号.
 */
export function nextInstanceId(save: SaveData) {
    if (save.NextInstanceId >= 0x7fffffff) throw new RangeError('实例编号超出范围')
    return save.NextInstanceId++
}

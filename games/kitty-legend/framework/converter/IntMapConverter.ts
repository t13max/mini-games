import * as Constants from '../defines/Constants.ts'
import {JsonConverter} from './JsonConverter.ts'
import {IntListConverter} from './IntListConverter.ts'

/**
 * 只序列化键的整数集合. 与原版 ToDictionary 一致, 重复键报错.
 */
export class IntMapConverter extends JsonConverter<Map<number, boolean>> {
    /**
     * 从配置值解析整数字典.
     */
    readJson(value?: string | null) {
        const result = new Map<number, boolean>()
        for (const id of new IntListConverter().readJson(value)) {
            if (result.has(id)) throw Error('重复键 ' + id)
            result.set(id, true)
        }
        return result
    }

    /**
     * 将整数字典转换为配置值.
     */
    writeJson(value: Map<number, boolean>) {
        return [...value.keys()].join(Constants.COMMA)
    }
}

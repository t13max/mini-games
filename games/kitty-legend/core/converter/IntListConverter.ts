import * as Constants from '../defines/Constants.ts'
import {JsonConverter} from './JsonConverter.ts'

/**
 * 整数列表. 空白字符串对应空列表.
 */
export class IntListConverter extends JsonConverter<number[]> {
    /**
     * 从配置值解析整数列表.
     */
    readJson(value?: string | null) {
        return value?.trim() ? value.split(Constants.COMMA).map(part => this.parseInt32(part)) : []
    }

    /**
     * 将整数列表转换为配置值.
     */
    writeJson(value: number[]) {
        return value.join(Constants.COMMA)
    }
}

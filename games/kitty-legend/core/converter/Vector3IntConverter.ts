import * as Constants from '../defines/Constants.ts'
import {JsonConverter} from './JsonConverter.ts'

/**
 * 整数三维坐标.
 */
export interface Vector3Int {
    x: number

    y: number

    z: number
}

/**
 * 将 "x,y,z" 字符串与 Vector3Int 互转, 格式非法时返回 (0,-1,0).
 */
export class Vector3IntConverter extends JsonConverter<Vector3Int> {
    /**
     * 从配置值解析三维坐标.
     */
    readJson(value?: string | null) {
        const parts = value?.split(Constants.COMMA)
        if (parts && parts.length >= 3) {
            try {
                return {x: this.parseInt32(parts[0]!), y: this.parseInt32(parts[1]!), z: this.parseInt32(parts[2]!)}
            } catch {
                // 原版坐标解析失败使用无效高度.
            }
        }
        return {x: 0, y: -1, z: 0}
    }

    /**
     * 将三维坐标转换为配置值.
     */
    writeJson({x, y, z}: Vector3Int) {
        return [x, y, z].join(Constants.COMMA)
    }
}

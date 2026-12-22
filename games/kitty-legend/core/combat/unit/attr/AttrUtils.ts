import {Constants as CombatConstants} from '../../Constants.ts'
import {Constants} from '../../../defines/Constants.ts'
import {AttrKey} from './AttrKey.ts'
const f = Math.fround

/**
 * 战斗属性配置工具.
 */
export class AttrUtils {
    /**
     * 基础属性转为固定值效果键, 已带偏移的效果键保持原值.
     */
    static toEffectKey(key: AttrKey): AttrKey {
        return key % 10 === 0 ? key + CombatConstants.VALUE_OFFSET : key
    }

    /**
     * 按属性编号和数值解析属性列表.
     */
    static parse(text: string) {
        if (!text) return []
        return text.split(Constants.COMMA).map(pair => {
            const parts = pair.split(Constants.ASTERISK)
            const [key, value] = parts.map(Number)
            if (
                parts.length !== 2 ||
                !parts[1]?.trim() ||
                !key ||
                !Object.hasOwn(AttrKey, key) ||
                value === undefined ||
                !Number.isFinite(value)
            ) {
                throw Error('未支持的增益属性: ' + pair)
            }
            return {key, value: f(value)}
        })
    }
}

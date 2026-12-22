import type {EquipEnhanceTemplate} from '../../template/EquipEnhanceTemplate.ts'
import type {EquipData} from '../../data/Datas.ts'
const f = Math.fround

/**
 * 解析星座, 装备和饰品的属性配置.
 */
export function parseAttrs(text: string) {
    const attrs = new Map<number, number>()
    if (!text) return attrs
    for (const pair of text.split(',')) {
        const parts = pair.split('*')
        const key = Number(parts[0]),
            value = Number(parts[1])
        if (
            !Number.isInteger(key) ||
            key <= 0 ||
            !parts[1] ||
            !Number.isFinite(value) ||
            parts.length !== 2 ||
            attrs.has(key)
        ) {
            throw Error('装备属性无效: ' + pair)
        }
        attrs.set(key, f(value))
    }
    return attrs
}

/**
 * 取得装备强化后的最终属性. 主属性和已强化的副属性分别读取强化倍率.
 */
export function getFinalAttrs(equip: EquipData, rules: EquipEnhanceTemplate[]) {
    const rule = rules.filter(item => item.Level <= equip.Level).sort((a, b) => b.Level - a.Level)[0]
    const attrs = new Map<number, number>()
    for (const [id, value] of Object.entries(equip.Attrs)) {
        const key = Number(id)
        const rate = !rule
            ? 0
            : key === equip.MainAttrKey
              ? rule.MainRate
              : equip.EnhancedSubAttrKeys.includes(key)
                ? rule.SubRate
                : 0
        attrs.set(key, f(f(value) * f(1 + f(rate / 100))))
    }
    return attrs
}

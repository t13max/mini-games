import type {ProductTemplate} from '../../template/ProductTemplate.ts'
import type {ProductData} from '../../data/Datas.ts'
import {RandomUtils} from '../../random/RandomUtils.ts'

function pick<T>(rows: T[], weight: (row: T, index: number) => number, random: RandomUtils) {
    const weights = rows.map((row, i) => Math.max(0, weight(row, i)))
    let value = random.next(weights.reduce((sum, w) => sum + w, 0))
    const selected = rows.find((_, index) => (value -= weights[index]!) < 0)
    if (selected === undefined) throw Error('商品权重无效')
    return selected
}

/**
 * 按槽位和权重生成商品, 建档, 换日和主动刷新共用.
 */
export function buildProducts(random: RandomUtils, products: ProductTemplate[]) {
    const available = products.filter(row => row.Weight > 0)
    const slots = new Set(available.map(row => row.Slot))
    if (!slots.size) throw Error('没有可刷新的商品配置')
    if (
        available.some(
            row =>
                row.DailyBuyLimit <= 0 ||
                row.PriceRates.length !== row.PriceRateWeights.length ||
                row.PriceRates.some(rate => rate <= 0) ||
                (row.PriceRates.length && !row.PriceRateWeights.some(weight => weight > 0))
        )
    ) {
        throw Error('商品购买上限或折扣配置无效')
    }
    const result: Record<number, ProductData> = {}
    // 与原版 GroupBy 一样按槽位首次出现顺序抽取. 排序会改变同种子的结果.
    for (const slot of slots) {
        const selected = pick(
            available.filter(row => row.Slot === slot),
            row => row.Weight,
            random
        )
        const {PriceRates, PriceRateWeights} = selected
        const rate = PriceRates.length ? pick(PriceRates, (_, i) => PriceRateWeights[i]!, random) : 10000
        result[slot] = {Index: slot, TemplateId: selected.Id, Count: selected.BuyCount, Lock: false, PriceRate: rate}
    }
    return result
}

import type {ProductTemplate, Tables} from '../template/Templates.ts'
import type {ProductData, ShopData} from '../data/Datas.ts'
import {getVanillaTables, TemplateManager} from '../template/TemplateManager.ts'
import {RechargeManager} from './RechargeManager.ts'
import {GiftPackManager} from './GiftPackManager.ts'
import {describeReward, RewardManager} from '../reward/RewardManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import type {ShopResp, RefreshShopReq, BuyProductReq} from '../contracts/ShopContracts.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import {fail} from '../defines/Result.ts'

/**
 * 按万分比折扣计算售价并向上取整.
 */
export function actualCost(cost: number, rate: number) {
    return Math.ceil((cost * rate) / 10000)
}

/**
 * 商店管理器.
 */
export class ShopManager extends ServiceBase {

    /**
     * 获取当前货架与购买记录.
     */
    getData() {
        return DataManager.inst().save.Shop
    }

    /**
     * 展示当前商店和签到信息. 只读取奖励描述, 打开面板不抽取奖励.
     */
    get() {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const {Shop: shop, Daily: daily} = save
        const rule = tables.ShopRuleTemplate[0]!
        const sign = tables.SignInTemplate.find(row => row.Day === daily.Day)
        const currency = (id: number) => tables.ItemTemplate.find(row => row.Id === id)!.Name
        return {
            signed: daily.SignedDays.includes(daily.Day),
            signRewardId: sign?.RewardId,
            signReward: sign && describeReward(tables, sign.RewardId),
            refreshCount: shop.DailyRefreshCount,
            refreshLimit: rule.DailyRefreshLimit,
            refreshCost: Object.keys(shop.ProductMap).length ? rule.RefreshCosts[shop.DailyRefreshCount] : 0,
            currencyId: rule.RefreshCostItemId,
            currency: currency(rule.RefreshCostItemId),
            balance: save.ItemMap[rule.RefreshCostItemId] ?? 0,
            products: Object.values(shop.ProductMap).map(row => {
                const template = tables.ProductTemplate.find(product => product.Id === row.TemplateId)!
                const bought = shop.DailyBuyCountMap[template.Id] ?? 0
                return {
                    slot: row.Index,
                    rewardId: template.RewardId,
                    currencyId: template.CostItemId,
                    name: template.Name,
                    count: row.Count,
                    priceRate: row.PriceRate,
                    locked: row.Lock,
                    cost: actualCost(template.CostCount, row.PriceRate),
                    currency: currency(template.CostItemId),
                    bought,
                    limit: template.DailyBuyLimit,
                    desc: describeReward(tables, template.RewardId)
                }
            })
        }
    }

    /**
     * 购买指定槽位商品. 当日限购按商品模板累计, 刷新货架不重置.
     */
    buy({index}: BuyProductReq) {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const shop = save.Shop
        const product = shop.ProductMap[index]
        if (!product || product.Lock) return fail(ErrorCode.NotUnlocked, '商品不存在或尚未解锁')
        if (product.Count <= 0) return fail(ErrorCode.InvalidState, '商品已经售罄')
        const template = tables.ProductTemplate.find(row => row.Id === product.TemplateId)
        if (!template) return fail(ErrorCode.TemplateNotFound, '商品模板不存在')
        const bought = shop.DailyBuyCountMap[template.Id] ?? 0
        if (bought >= template.DailyBuyLimit) return fail(ErrorCode.InvalidState, '商品已经达到每日购买上限')
        const cost = actualCost(template.CostCount, product.PriceRate)
        if (!InventoryManager.inst().consume({itemId: template.CostItemId, count: cost}).success)
            return fail(ErrorCode.ResourceNotEnough, '购买货币不足')
        const preview = RewardManager.inst().preview({rewardId: template.RewardId})
        if (!preview.success) return preview
        const firstId = save.NextInstanceId
        const reward = RewardManager.inst().receive({rewardId: template.RewardId})
        if (!reward.success) return reward
        product.Count--
        shop.DailyBuyCountMap[template.Id] = bought + 1
        return {
            ...reward,
            response: RewardManager.inst().getIssuedReward(save, firstId, reward.entries),
            data: '购买成功，获得 ' + reward.data
        }
    }

    /**
     * 消耗金币主动刷新全部商店槽位.
     */
    refresh(_req: RefreshShopReq = {}) {
        const shop = this.getData()
        const rule = TemplateManager.inst().tables.ShopRuleTemplate[0]!
        const active = Object.keys(shop.ProductMap).length > 0
        if (active) {
            if (shop.DailyRefreshCount >= rule.DailyRefreshLimit)
                return fail(ErrorCode.InvalidState, '今日商店主动刷新次数已经用完')
            const count = rule.RefreshCosts[shop.DailyRefreshCount]
            if (count === undefined) return fail(ErrorCode.InvalidState, '商店刷新消耗配置不存在')
            const cost = InventoryManager.inst().consume({itemId: rule.RefreshCostItemId, count})
            if (!cost.success)
                return fail(
                    cost.errorCode === ErrorCode.ResourceNotEnough
                        ? ErrorCode.ResourceNotEnough
                        : ErrorCode.InvalidState,
                    '商店刷新金币不足'
                )
        }
        this.refreshData()
        if (active) shop.DailyRefreshCount++
        return {success: true as const, data: '已刷新商店'}
    }

    /**
     * 换日和主动刷新共用同一随机序列.
     */
    refreshData(save = DataManager.inst().save) {
        const tables = TemplateManager.inst().tables
        const shop = save.Shop
        const random = RandomUtils.forSave(save)
        shop.ProductMap = this.buildProducts(random, tables.ProductTemplate)
        shop.RollCount++
        shop.RefreshCount++
    }

    /**
     * 跨日重置刷新次数和限购记录.
     */
    resetDailyData() {
        const shop = this.getData()
        shop.DailyBuyCountMap = {}
        shop.DailyRefreshCount = 0
    }

    /**
     * 商品展示不推进随机数. 使用当前生效的配置, 支持 Mod 替换价格和奖励.
     */
    getPurchaseCatalog(tables: Tables = getVanillaTables()) {
        return {
            gifts: tables.GiftPackTemplate.map(row => ({
                id: row.Id,
                name: row.Name,
                cost: row.CostCount,
                itemId: row.CostItemId,
                currency: tables.ItemTemplate.find(item => item.Id === row.CostItemId)?.Name ?? '#' + row.CostItemId,
                rewardId: row.RewardId,
                reward: describeReward(tables, row.RewardId)
            })),
            recharges: tables.RechargeTemplate.map(row => ({
                id: row.Id,
                name: row.Name,
                price: row.Price,
                rewardId: row.RewardId,
                reward: describeReward(tables, row.RewardId)
            }))
        }
    }

    /**
     * 获取礼包购买记录和充值购买记录, 新订单排在前面.
     */
    getOrders() {
        return [...GiftPackManager.inst().getProgress(), ...RechargeManager.inst().getProgress()].sort(
            (a, b) => b.orderId - a.orderId
        )
    }

    private pick<T>(rows: T[], weight: (row: T, index: number) => number, random: RandomUtils) {
        const weights = rows.map((row, i) => Math.max(0, weight(row, i)))
        let value = random.next(weights.reduce((sum, w) => sum + w, 0))
        const selected = rows.find((_, index) => (value -= weights[index]!) < 0)
        if (selected === undefined) throw Error('商品权重无效')
        return selected
    }

    /**
     * 按槽位和权重生成商品, 建档, 换日和主动刷新共用.
     */
    buildProducts(random: RandomUtils, products: ProductTemplate[]) {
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
            const selected = this.pick(
                available.filter(row => row.Slot === slot),
                row => row.Weight,
                random
            )
            const {PriceRates, PriceRateWeights} = selected
            const rate = PriceRates.length ? this.pick(PriceRates, (_, i) => PriceRateWeights[i]!, random) : 10000
            result[slot] = {
                Index: slot,
                TemplateId: selected.Id,
                Count: selected.BuyCount,
                Lock: false,
                PriceRate: rate
            }
        }
        return result
    }
}

/**
 * 根据货架和商品配置补齐名称, 折扣和限购信息.
 */
export function getShop(data: ShopData, tables: Tables): ShopResp {
    const rule = tables.ShopRuleTemplate[0]!
    const {RefreshCount, DailyRefreshCount} = data
    const Products = Object.values(data.ProductMap)
        .sort((a, b) => a.Index - b.Index)
        .map(product => {
            const {Name, Desc, RewardId, CostItemId, CostCount, DailyBuyLimit} = tables.ProductTemplate.find(
                row => row.Id === product.TemplateId
            )!
            return {
                ...product,
                Name,
                Desc,
                RewardId,
                CostItemId,
                CostCount: actualCost(CostCount, product.PriceRate),
                DailyBoughtCount: data.DailyBuyCountMap[product.TemplateId] ?? 0,
                DailyBuyLimit
            }
        })
    return {
        RefreshCount,
        DailyRefreshCount,
        DailyRefreshLimit: rule.DailyRefreshLimit,
        NextRefreshCost: rule.RefreshCosts[DailyRefreshCount] ?? 0,
        Products
    }
}

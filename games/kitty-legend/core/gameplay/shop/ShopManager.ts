import {RewardManager} from '../reward/RewardManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {TemplateManager} from '../../template/TemplateManager.ts'
import {DataManager} from '../../data/DataManager.ts'
import {getIssuedReward} from '../reward/RewardResult.ts'
import {ServiceBase} from '../../service/ServiceBase.ts'
import type {ShopResp} from '../../contracts/ShopContracts.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {ShopData} from '../../data/Datas.ts'
import type {RefreshShopReq} from '../../contracts/ShopContracts.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {buildProducts} from './ProductGenerator.ts'
import {RandomUtils} from '../../random/RandomUtils.ts'
import {describeReward} from '../reward/RewardManager.ts'
import {fail} from '../../defines/Result.ts'
import type {BuyProductReq} from '../../contracts/ShopContracts.ts'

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
            response: getIssuedReward(save, firstId, reward.entries),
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
    refreshData() {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const shop = this.getData()
        const random = RandomUtils.forSave(save)
        shop.ProductMap = buildProducts(random, tables.ProductTemplate)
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
}

/**
 * 根据货架和商品配置补齐名称, 折扣和限购信息.
 */
export function getShop(data: ShopData, tables: GameTables): ShopResp {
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

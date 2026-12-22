/**
 * 刷新商店请求.
 */
export interface RefreshShopReq {}

/**
 * 购买商品请求.
 */
export interface BuyProductReq {
    /**
     * 商品槽位.
     */
    index: number
}

/**
 * 商品响应.
 */
export interface ProductInfo {
    /**
     * 商品槽位.
     */
    Index: number

    /**
     * 商品模板 ID.
     */
    TemplateId: number

    /**
     * 商品名称.
     */
    Name: string

    /**
     * 商品描述.
     */
    Desc: string

    /**
     * 购买后发放的奖励 ID.
     */
    RewardId: number

    /**
     * 购买消耗的道具 ID.
     */
    CostItemId: number

    /**
     * 剩余购买次数.
     */
    Count: number

    /**
     * 是否锁定.
     */
    Lock: boolean

    /**
     * 价格比例, 万分比.
     */
    PriceRate: number

    /**
     * 本次购买实际消耗数量.
     */
    CostCount: number

    /**
     * 当天已经购买数量.
     */
    DailyBoughtCount: number

    /**
     * 每日购买上限.
     */
    DailyBuyLimit: number
}

/**
 * 商店响应.
 */
export interface ShopResp {
    /**
     * 刷新次数.
     */
    RefreshCount: number

    /**
     * 当日主动刷新次数.
     */
    DailyRefreshCount: number

    /**
     * 每日主动刷新次数上限.
     */
    DailyRefreshLimit: number

    /**
     * 下一次主动刷新需要的金币数量, 达到上限时为 0.
     */
    NextRefreshCost: number

    /**
     * 商品集合.
     */
    Products: ProductInfo[]
}

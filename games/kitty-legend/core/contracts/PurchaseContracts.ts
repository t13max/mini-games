import type {RewardResp} from './RewardContracts.ts'

/**
 * 购买礼包请求.
 */
export interface PurchaseGiftPackReq {
    /**
     * 礼包 ID.
     */
    giftPackId: number
}

/**
 * 购买礼包响应.
 */
export interface PurchaseGiftPackResp {
    /**
     * 生成的订单 ID.
     */
    OrderId: number

    /**
     * 礼包 ID.
     */
    GiftPackId: number

    /**
     * 本次购买消耗的道具 ID.
     */
    CostItemId: number

    /**
     * 本次购买消耗的道具数量.
     */
    CostCount: number

    /**
     * 礼包奖励.
     */
    Reward: RewardResp
}

/**
 * 充值请求.
 */
export interface RechargeReq {
    /**
     * 充值商品 ID.
     */
    rechargeId: number
}

/**
 * 充值响应.
 */
export interface RechargeResp {
    /**
     * 生成的订单 ID.
     */
    OrderId: number

    /**
     * 充值商品 ID.
     */
    RechargeId: number

    /**
     * 模拟支付价格, 单位为元.
     */
    Price: number

    /**
     * 充值到账奖励.
     */
    Reward: RewardResp
}

/**
 * 礼包购买订单明细.
 */
export interface GiftPackOrderInfo {
    /**
     * 订单 ID.
     */
    OrderId: number

    /**
     * 礼包 ID.
     */
    GiftPackId: number

    /**
     * 创建时间戳.
     */
    CreateAt: number
}

/**
 * 充值订单明细.
 */
export interface RechargeOrderInfo {
    /**
     * 订单 ID.
     */
    OrderId: number

    /**
     * 充值商品 ID.
     */
    RechargeId: number

    /**
     * 创建时间戳.
     */
    CreateAt: number
}

/**
 * 礼包购买记录响应.
 */
export interface GiftPackProgressResp {
    /**
     * 礼包购买订单集合.
     */
    Orders: GiftPackOrderInfo[]
}

/**
 * 充值购买记录响应.
 */
export interface RechargeProgressResp {
    /**
     * 充值订单集合.
     */
    Orders: RechargeOrderInfo[]
}

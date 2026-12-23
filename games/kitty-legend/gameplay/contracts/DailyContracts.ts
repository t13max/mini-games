import type {RewardResp} from './RewardContracts.ts'
import type {ShopResp} from './ShopContracts.ts'

/**
 * 查询每日状态请求.
 */
export interface GetDailyReq {}

/**
 * 领取签到奖励请求.
 */
export interface SignInReq {}

/**
 * 进入下一天请求.
 */
export interface AdvanceDayReq {}

/**
 * 每日状态响应.
 */
export interface DailyResp {
    /**
     * 当前游戏日.
     */
    Day: number

    /**
     * 当前体力.
     */
    Stamina: number

    /**
     * 已领取签到奖励的游戏日.
     */
    SignedDays: number[]
}

/**
 * 签到响应.
 */
export interface SignInResp {
    /**
     * 每日状态.
     */
    Daily: DailyResp

    /**
     * 签到奖励.
     */
    Reward: RewardResp
}

/**
 * 进入下一天响应.
 */
export interface AdvanceDayResp {
    /**
     * 每日状态.
     */
    Daily: DailyResp

    /**
     * 刷新后的商店.
     */
    Shop: ShopResp
}

/**
 * 游戏内显示的每日状态, 使用独立的签到日期列表.
 */
export interface DailyStatusResp {
    /**
     * 当前游戏日.
     */
    day: number

    /**
     * 使用后的体力.
     */
    stamina: number

    /**
     * 已签到的日期.
     */
    signedDays: number[]
}

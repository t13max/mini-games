import {previewReward} from '../reward/RewardResult.ts'
import {getIssuedReward} from '../reward/RewardResult.ts'
import type {SignInResp} from '../../contracts/DailyContracts.ts'
import type {
    PurchaseGiftPackReq,
    RechargeReq,
    PurchaseGiftPackResp,
    RechargeResp
} from '../../contracts/PurchaseContracts.ts'
import {DailyManager} from '../daily/DailyManager.ts'
import {GiftPackManager} from './GiftPackManager.ts'
import {RechargeManager} from './RechargeManager.ts'
import type {ResolveRewardReq, RewardInfo, RewardResp} from '../../contracts/RewardContracts.ts'
import {gameplay} from '../../service/GameplayService.ts'
import type {Result} from '../../service/Result.ts'
import type {BuyProductReq} from '../../contracts/ShopContracts.ts'
import {ShopManager} from './ShopManager.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {SaveManager} from '../save/SaveManager.ts'

/**
 * 商店交易, 每日签到和奖励. 多个玩法管理器使用同一存档事务.
 */
export class ShopService {
    constructor(private readonly saves: SaveManager, private readonly tables: GameTables) {}

    /**
     * 在同一个存档副本中处理扣款, 发奖, 订单记录和跨日重置. 购买失败不扣款.
     */
    purchaseGiftPack(
        req: PurchaseGiftPackReq
    ): Result<string> & {reward?: RewardInfo; response?: PurchaseGiftPackResp} {
        return this.saves.mutate((next, now) => gameplay(next, this.tables, GiftPackManager).purchase(req, now))
    }

    /**
     * 模拟充值并写入本地订单.
     */
    recharge(req: RechargeReq): Result<string> & {reward?: RewardInfo; response?: RechargeResp} {
        return this.saves.mutate((next, now) => gameplay(next, this.tables, RechargeManager).purchase(req, now))
    }

    /**
     * 购买指定货位的商品.
     */
    buyProduct(req: BuyProductReq): Result<string> & {response?: RewardResp} {
        return this.saves.mutate(next => {
            const firstId = next.NextInstanceId
            const result = gameplay(next, this.tables, ShopManager).buy(req)
            if (!result.success) return result
            return {...result, response: getIssuedReward(next, firstId, result.entries)}
        })
    }

    /**
     * 主动刷新商店货位.
     */
    refreshShop() {
        return this.saves.mutate(next => gameplay(next, this.tables, ShopManager).refresh())
    }

    /**
     * 进入下一游戏日并重置每日进度.
     */
    advanceDay() {
        return this.saves.mutate(next => gameplay(next, this.tables, DailyManager).advanceDay())
    }

    /**
     * 签到并发放当天奖励.
     */
    signIn(): Result<string> & {reward?: RewardInfo; response?: SignInResp} {
        return this.saves.mutate(next => gameplay(next, this.tables, DailyManager).signIn())
    }

    /**
     * 按原版规则预览或领取奖励. 随机预览也需要持久化随机进度.
     */
    reward(
        req: ResolveRewardReq
    ): Result<string> & {response?: RewardResp; entries?: RewardInfo['entries']; reward?: RewardInfo | undefined} {
        return this.saves.mutate(next => {
            const firstId = next.NextInstanceId
            const result = gameplay(next, this.tables, RewardManager).resolveReward(req)
            if (!result.success) return result
            const response = req.receive
                ? getIssuedReward(next, firstId, result.entries)
                : previewReward(result.entries, this.tables)
            return {...result, response}
        })
    }
}

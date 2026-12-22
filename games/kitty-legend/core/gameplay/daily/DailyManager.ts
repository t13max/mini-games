import {ShopManager} from '../shop/ShopManager.ts'
import {RewardManager} from '../reward/RewardManager.ts'
import {TemplateManager} from '../../template/TemplateManager.ts'
import {DataManager} from '../../data/DataManager.ts'
import {getIssuedReward} from '../reward/RewardResult.ts'
import type {SignInResp} from '../../contracts/DailyContracts.ts'
import type {GetDailyReq, SignInReq, AdvanceDayReq} from '../../contracts/DailyContracts.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import type {DailyStatusResp} from '../../contracts/DailyContracts.ts'
import {StaminaManager} from './StaminaManager.ts'
import type {SaveData} from '../../data/Datas.ts'
import {fail} from '../../defines/Result.ts'

/**
 * 每日玩法管理器.
 */
export class DailyManager extends StaminaManager {
    /**
     * 获取当前每日状态.
     */
    get(_req: GetDailyReq = {}) {
        return DailyManager.toResp(this.getData())
    }

    /**
     * 复制每日状态供外部查询.
     */
    static toResp(data: SaveData['Daily']): DailyStatusResp {
        return {day: data.Day, stamina: data.Stamina, signedDays: [...data.SignedDays].sort((a, b) => a - b)}
    }

    /**
     * 进入下一游戏日, 恢复体力并刷新商店.
     */
    advanceDay(_req: AdvanceDayReq = {}) {
        const shop = ShopManager.inst()
        shop.refreshData()
        const daily = this.getData()
        daily.Day++
        this.initializeData()
        shop.resetDailyData()
        return {success: true as const, data: '已进入第 ' + daily.Day + ' 天，体力重置为 ' + daily.Stamina}
    }

    /**
     * 领取当前游戏日的签到奖励. 没有配置的日期不循环领取.
     */
    signIn(_req: SignInReq = {}) {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const daily = save.Daily
        if (daily.SignedDays.includes(daily.Day)) return fail(ErrorCode.InvalidState, '今日签到奖励已经领取')
        const sign = tables.SignInTemplate.find(row => row.Day === daily.Day)
        if (!sign) return fail(ErrorCode.TemplateNotFound, '今日签到配置不存在')
        const first = DataManager.inst().save.NextInstanceId
        const reward = RewardManager.inst().receive({rewardId: sign.RewardId})
        if (!reward.success) return reward
        daily.SignedDays.push(daily.Day)
        const response: SignInResp = {
            Daily: structuredClone(daily),
            Reward: getIssuedReward(DataManager.inst().save, first, reward.entries)
        }
        return {...reward, response, data: '签到成功，获得 ' + reward.data}
    }
}

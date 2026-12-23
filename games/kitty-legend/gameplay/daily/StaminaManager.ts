import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import {fail} from '../defines/Result.ts'

/**
 * 体力的读取和变更只依赖当前存档, 背包使用道具时无需加载签到奖励与商店.
 */
export class StaminaManager extends ServiceBase {

    /**
     * 每个游戏日的基础体力.
     */
    static readonly dailyStamina = 120

    /**
     * 获取当前游戏日数据.
     */
    getData() {
        return DataManager.inst().save.Daily
    }

    /**
     * 初始化游戏日和体力.
     */
    initializeData() {
        this.getData().Stamina = StaminaManager.dailyStamina
    }

    /**
     * 判断体力能否支付本次消耗.
     */
    hasStamina(count: number) {
        return this.getData().Stamina >= count
    }

    /**
     * 按玩法消耗体力.
     */
    consumeStamina(count: number) {
        if (!Number.isInteger(count) || count < 0)
            return {success: false, errorCode: ErrorCode.InvalidArgument, message: '体力消耗不能为负数'} as const
        if (!this.hasStamina(count)) return fail(ErrorCode.ResourceNotEnough, '体力不足')
        this.getData().Stamina -= count
        return {success: true, data: this.getData().Stamina} as const
    }

    /**
     * 恢复体力, 允许超过每日基础值.
     */
    addStamina(count: number) {
        const stamina = this.getData().Stamina + count
        if (!Number.isInteger(stamina) || stamina < 0 || stamina > 0x7fffffff) throw new RangeError('体力超出范围')
        return (this.getData().Stamina = stamina)
    }
}

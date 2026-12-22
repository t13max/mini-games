import type {DrawType} from '../defines/GameplayEnums.ts'
import type {RewardResp} from './RewardContracts.ts'

/**
 * 抽卡请求.
 */
export interface DrawReq {
    /**
     * 卡池 ID, 0 表示使用当前卡池.
     */
    poolId?: number

    /**
     * 抽取次数类型.
     */
    count: DrawType

    /**
     * 特殊抽卡券道具 ID, 0 表示使用卡池默认消耗.
     */
    ticketItemId?: number

    /**
     * 默认召唤券不足时是否允许使用替代货币.
     */
    allowDiamond?: boolean
}

/**
 * 抽卡响应.
 */
export interface DrawResp {
    /**
     * 卡池 ID.
     */
    PoolId: number

    /**
     * 总抽取次数.
     */
    TotalCount: number

    /**
     * 本次抽取实际消耗的道具 ID.
     */
    CostItemId: number

    /**
     * 本次抽取实际消耗的道具数量.
     */
    CostCount: number

    /**
     * 抽取奖励.
     */
    Reward: RewardResp

    /**
     * 转化为重复角色数量的结果.
     */
    Duplicates: DuplicateUnitInfo[]
}

/**
 * 查询抽卡进度请求.
 */
export interface GetDrawProgressReq {
    /**
     * 卡池 ID, 0 表示当前卡池.
     */
    poolId: number
}

/**
 * 单个卡池抽卡进度响应.
 */
export interface DrawProgressResp {
    /**
     * 卡池 ID.
     */
    PoolId: number

    /**
     * 总抽取次数.
     */
    TotalCount: number

    /**
     * 当前四星保底累计次数.
     */
    FourStarPityCount: number

    /**
     * 当前五星保底累计次数.
     */
    FiveStarPityCount: number
}

/**
 * 重复角色转化响应.
 */
export interface DuplicateUnitInfo {
    /**
     * 持有单位实例 ID.
     */
    UnitId: number

    /**
     * 单位模板 ID.
     */
    TemplateId: number

    /**
     * 转化后的可用重复角色数量.
     */
    DuplicateCount: number
}

/**
 * 卡池进度面板使用的计数与保底次数.
 */
export interface DrawPoolProgressResp {
    /**
     * 卡池编号.
     */
    id: DrawProgressResp['PoolId']

    /**
     * 累计抽取次数.
     */
    total: DrawProgressResp['TotalCount']

    /**
     * 四星保底计数.
     */
    four: DrawProgressResp['FourStarPityCount']

    /**
     * 五星保底计数.
     */
    five: DrawProgressResp['FiveStarPityCount']
}

import type {ItemResp} from './InventoryContracts.ts'
import type {UnitResp} from './UnitContracts.ts'
import type {EquipResp, AccessoryResp} from './EquipmentContracts.ts'

/**
 * 奖励请求.
 */
export interface RewardReq {
    /**
     * 奖励模板 ID.
     */
    rewardId: number
}

/**
 * 奖励响应.
 */
export interface RewardResp {
    /**
     * 道具奖励.
     */
    Items: ItemResp[]

    /**
     * 单位奖励.
     */
    Units: UnitResp[]

    /**
     * 装备奖励.
     */
    Equips: EquipResp[]

    /**
     * 饰品奖励.
     */
    Accessories: AccessoryResp[]
}

/**
 * 已领取的奖励快照. 事件监听者只能读取条目, 不能修改存档.
 */
export interface RewardInfo {
    /**
     * 奖励模板 ID.
     */
    readonly rewardId: number

    /**
     * 奖励内容明细.
     */
    readonly entries: readonly RewardEntryInfo[]
}

/**
 * 单项奖励及其展示名称.
 */
export interface RewardEntryInfo {
    /**
     * 奖励类型.
     */
    readonly type: number

    /**
     * 模板 ID.
     */
    readonly id: number

    /**
     * 数量.
     */
    readonly count: number

    /**
     * 展示名称.
     */
    readonly name: string
}

/**
 * 按预览或领取方式处理奖励.
 */
export interface ResolveRewardReq {
    /**
     * 奖励模板 ID.
     */
    rewardId: number

    /**
     * 是否实际领取奖励.
     */
    receive: boolean
}

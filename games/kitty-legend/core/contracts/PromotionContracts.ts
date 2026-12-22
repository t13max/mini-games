import type {ItemResp} from './InventoryContracts.ts'
import type {UnitResp} from './UnitContracts.ts'

/**
 * 单位升级请求.
 */
export interface LevelUpUnitReq {
    /**
     * 单位实例 ID.
     */
    unitId: number

    /**
     * 目标等级.
     */
    targetLevel: number
}

/**
 * 提升单位成长阶段请求.
 */
export interface AdvanceUnitStageReq {
    /**
     * 单位实例 ID.
     */
    unitId: number
}

/**
 * 单位升星请求.
 */
export interface UpgradeUnitQualityReq {
    /**
     * 目标单位实例 ID.
     */
    unitId: number
}

/**
 * 重复角色转换为星辉请求.
 */
export interface ConvertDuplicateUnitReq {
    /**
     * 目标单位实例 ID.
     */
    unitId: number

    /**
     * 转换的重复角色数量.
     */
    count: number
}

/**
 * 重复角色转换为星辉响应.
 */
export interface ConvertDuplicateUnitResp {
    /**
     * 转换后的单位信息.
     */
    Unit: UnitResp

    /**
     * 转换后持有的星辉道具信息.
     */
    Starshine: ItemResp

    /**
     * 本次转换的重复角色数量.
     */
    ConvertedCount: number
}

/**
 * 单位合成请求.
 */
export interface ComposeUnitReq {
    /**
     * 合成模板 ID.
     */
    composeTemplateId: number

    /**
     * 材料单位实例 ID 集合.
     */
    materialUnitIds: number[]
}

/**
 * 提升单位命座请求.
 */
export interface UpgradeConstellationReq {
    /**
     * 单位实例 ID.
     */
    unitId: number
}

/**
 * 设置重复角色数量.
 */
export interface SetDuplicateReq {
    /**
     * 单位实例 ID.
     */
    unitId: number

    /**
     * 操作数量.
     */
    count: number
}

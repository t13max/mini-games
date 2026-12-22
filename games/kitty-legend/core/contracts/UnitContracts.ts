/**
 * 查询单位请求.
 */
export interface GetUnitReq {
    /**
     * 单位实例 ID.
     */
    unitId: number
}

/**
 * 创建单位请求.
 */
export interface CreateUnitReq {
    /**
     * 单位模板 ID.
     */
    templateId: number

    /**
     * 操作数量.
     */
    count: number
}

/**
 * 移除单位请求.
 */
export interface RemoveUnitReq {
    /**
     * 单位实例 ID.
     */
    unitId: number
}

/**
 * 单位响应.
 */
export interface UnitResp {
    /**
     * 单位实例 ID.
     */
    Id: number

    /**
     * 单位模板 ID.
     */
    TemplateId: number

    /**
     * 单位等级.
     */
    Level: number

    /**
     * 单位额外品质.
     */
    Quality: number

    /**
     * 命座等级.
     */
    Constellation: number

    /**
     * 可用重复角色数量.
     */
    DuplicateCount: number

    /**
     * 成长阶段, 0 为初始, 1 为进化, 2 为觉醒.
     */
    Stage: number

    /**
     * 装备槽位与装备实例 ID 的映射.
     */
    EquipIdMap: Record<number, number>

    /**
     * 饰品实例 ID 集合.
     */
    AccessoryIds: number[]
}

/**
 * 单位列表响应.
 */
export interface UnitListResp {
    /**
     * 单位集合.
     */
    Units: UnitResp[]
}

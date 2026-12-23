/**
 * 查询开局可选角色请求.
 */
export interface GetStarterUnitsReq {}

/**
 * 开局可选角色响应.
 */
export interface StarterUnitsResp {
    /**
     * 是否已经完成选择.
     */
    Selected: boolean

    /**
     * 已经选择获得的单位实例 ID, 尚未选择时为 0.
     */
    SelectedUnitId: number

    /**
     * 可选择的单位模板 ID.
     */
    UnitTemplateIds: number[]
}

/**
 * 选择开局角色请求.
 */
export interface SelectStarterUnitReq {
    /**
     * 单位模板 ID.
     */
    templateId: number
}

/**
 * 查询玩家流程请求.
 */
export interface GetPlayerProgressReq {}

/**
 * 玩家流程响应.
 */
export interface PlayerProgressResp {
    /**
     * 是否已经选择开局角色.
     */
    StarterSelected: boolean

    /**
     * 开局选择获得的单位实例 ID, 尚未选择时为 0.
     */
    StarterUnitId: number
}

/**
 * 查询主城玩家概览请求.
 */
export interface GetPlayerOverviewReq {}

/**
 * 主城玩家概览响应.
 */
export interface PlayerOverviewResp {
    /**
     * 玩家显示名称.
     */
    Name: string

    /**
     * 头像使用的单位模板 ID.
     */
    AvatarUnitTemplateId: number

    /**
     * 当前持有角色数量.
     */
    UnitCount: number

    /**
     * 当前全部角色的综合战力.
     */
    Power: number
}

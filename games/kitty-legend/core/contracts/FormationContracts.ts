/**
 * 查询阵容请求.
 */
export interface GetFormationReq {
    /**
     * 玩法类型.
     */
    type: number

    /**
     * 队伍序号, 从 1 开始.
     */
    teamIndex?: number
}

/**
 * 设置阵容请求.
 */
export interface SetFormationReq {
    /**
     * 玩法类型.
     */
    type: number

    /**
     * 队伍序号, 从 1 开始.
     */
    teamIndex: number

    /**
     * 位置与单位实例 ID 的映射.
     */
    positions: Record<number, number>
}

/**
 * 阵容响应.
 */
export interface FormationResp {
    /**
     * 玩法类型.
     */
    Type: number

    /**
     * 位置与单位实例 ID 的映射.
     */
    PositionUnitMap: Record<number, number>

    /**
     * 该玩法保存的全部队伍.
     */
    Teams: FormationTeamInfo[]
}

/**
 * 单支队伍响应明细.
 */
export interface FormationTeamInfo {
    /**
     * 队伍序号, 从 1 开始.
     */
    TeamIndex: number

    /**
     * 位置与单位实例 ID 的映射.
     */
    PositionUnitMap: Record<number, number>
}

/**
 * 查询试战队伍.
 */
export interface GetTeamLoadoutReq {
    /**
     * 阵型类型.
     */
    type: number

    /**
     * 队伍序号.
     */
    teamIndex: number
}

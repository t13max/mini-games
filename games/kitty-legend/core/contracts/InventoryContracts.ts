/**
 * 查询道具请求.
 */
export interface GetItemReq {
    /**
     * 道具模板 ID.
     */
    itemId: number
}

/**
 * 增加道具请求.
 */
export interface AddItemReq {
    /**
     * 道具模板 ID.
     */
    itemId: number

    /**
     * 增加数量.
     */
    count: number
}

/**
 * 消耗道具请求.
 */
export interface ConsumeItemReq {
    /**
     * 道具模板 ID.
     */
    itemId: number

    /**
     * 消耗数量.
     */
    count: number
}

/**
 * 使用道具请求.
 */
export interface UseItemReq {
    /**
     * 道具模板 ID.
     */
    itemId: number

    /**
     * 使用数量.
     */
    count: number
}

/**
 * 使用道具响应.
 */
export interface UseItemResp {
    /**
     * 道具模板 ID.
     */
    ItemId: number

    /**
     * 剩余数量.
     */
    RemainCount: number

    /**
     * 使用后的体力.
     */
    Stamina: number
}

/**
 * 道具响应.
 */
export interface ItemResp {
    /**
     * 道具模板 ID.
     */
    ItemId: number

    /**
     * 当前数量.
     */
    Count: number
}

/**
 * 背包响应.
 */
export interface InventoryResp {
    /**
     * 道具集合.
     */
    Items: ItemResp[]
}

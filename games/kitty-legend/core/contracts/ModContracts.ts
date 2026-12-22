/**
 * 保存 Mod 顺序请求.
 */
export interface SetModOrderReq {
    /**
     * 按加载先后排列的 Mod ID 集合.
     */
    Ids: string[]
}

/**
 * Mod 摘要响应.
 */
export interface ModResp {
    /**
     * Mod 唯一标识.
     */
    Id: string

    /**
     * Mod 显示名称.
     */
    Name: string

    /**
     * Mod 版本号.
     */
    Version: string

    /**
     * Mod 作者.
     */
    Author: string

    /**
     * Mod 简介.
     */
    Description: string

    /**
     * 程序集文件名.
     */
    Assembly: string

    /**
     * 有效内容命名空间.
     */
    Namespace: string

    /**
     * 依赖的 Mod ID 集合.
     */
    Dependencies: string[]

    /**
     * 清单中的默认加载顺序.
     */
    LoadOrder: number

    /**
     * 当前显示和下次启动使用的顺序.
     */
    Order: number

    /**
     * Mod 来源路径.
     */
    SourcePath: string

    /**
     * Mod 来源类型.
     */
    SourceType: string

    /**
     * 当前运行是否已成功加载.
     */
    IsLoaded: boolean

    /**
     * 是否为内置 Mod.
     */
    IsBuiltIn: boolean
}

/**
 * Mod 列表响应.
 */
export interface ModListResp {
    /**
     * Mod 摘要集合.
     */
    Mods: ModResp[]
}

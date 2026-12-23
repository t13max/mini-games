/**
 * mod.json 的反序列化结构.
 */
export interface ModManifest {
    /**
     * Mod 唯一标识.
     */
    id: string

    /**
     * Mod 显示名称.
     */
    name: string

    /**
     * Mod 版本号.
     */
    version: string

    /**
     * Mod 作者.
     */
    author: string

    /**
     * 程序集文件名.
     */
    assembly: string

    /**
     * 内容命名空间.
     */
    namespace: string

    /**
     * 依赖的 Mod ID 集合.
     */
    dependencies: string[]

    /**
     * 清单中的默认加载顺序.
     */
    loadOrder: number

    /**
     * Mod 简介.
     */
    description: string

    /**
     * 项目内的入口类名, 或包内的 TS 或 JS 文件名.
     */
    entry?: string
}

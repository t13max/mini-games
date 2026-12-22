/**
 * 描述 pack.json 中的贴图包清单.
 */
export interface TexturePackManifest {
    /**
     * 贴图包唯一编号.
     */
    id: string

    /**
     * 界面显示名称.
     */
    name: string

    /**
     * 作者名称.
     */
    author: string

    /**
     * 版本号.
     */
    version: string

    /**
     * 贴图包简介.
     */
    description: string

    /**
     * 单张贴图的宽高像素.
     */
    textureSize: number
}

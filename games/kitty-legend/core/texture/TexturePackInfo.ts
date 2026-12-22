import type {TexturePackManifest} from './TexturePackManifest.ts'
import type {IFileProvider} from '../io/IFileProvider.ts'

/**
 * 材质包元数据, 唯一编号取文件夹名或 ZIP 文件名.
 */
export class TexturePackInfo implements TexturePackManifest {
    /**
     * 材质包唯一标识.
     */
    readonly id: string

    /**
     * 显示名称.
     */
    readonly name: string

    /**
     * 作者.
     */
    readonly author: string

    /**
     * 版本.
     */
    readonly version: string

    /**
     * 材质包说明.
     */
    readonly description: string

    /**
     * 建议贴图尺寸.
     */
    readonly textureSize: number

    constructor(readonly provider: IFileProvider) {
        const id = provider.sourcePath
            .replaceAll('\\', '/')
            .replace(/\/$/, '')
            .split('/')
            .pop()
            ?.replace(/\.zip$/i, '')
        if (!id || !provider.exists('pack.json')) throw Error('缺少材质包名称或 pack.json')
        const manifest = JSON.parse(new TextDecoder().decode(provider.openRead('pack.json')))
        if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw Error('材质包清单无效 ' + id)
        this.id = id
        this.name = String(manifest.name || id)
        this.author = String(manifest.author ?? '')
        this.version = String(manifest.version ?? '')
        this.description = String(manifest.description ?? '')
        this.textureSize = manifest.textureSize ?? 64
        if (!Number.isSafeInteger(this.textureSize) || this.textureSize <= 0) throw Error('贴图尺寸无效 ' + id)
    }

    /**
     * 来源是否为压缩包.
     */
    get isZip() {
        return /\.zip$/i.test(this.provider.sourcePath)
    }
}

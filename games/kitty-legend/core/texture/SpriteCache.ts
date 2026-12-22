import {ServiceBase} from '../service/ServiceBase.ts'
import type {CacheRegistry} from '../cache/CacheRegistry.ts'
import type {TexturePackManager, TextureFile} from './TexturePackManager.ts'

/**
 * 按名称惰性创建图片地址. 包切换或卸载时释放浏览器资源.
 */
export abstract class SpriteCache extends ServiceBase {
    private textures?: Map<string, TextureFile>

    private readonly sprites = new Map<string, string>()

    private unregister?: () => void

    constructor(
        private readonly registry: CacheRegistry,
        private readonly packs: TexturePackManager,
        private readonly directory: string
    ) {
        super()
    }

    /**
     * 注册贴图缓存清理回调.
     */
    override initialize() {
        this.unregister ??= this.registry.register(() => this.clear())
    }

    private files() {
        return (this.textures ??= this.packs.getMergedTextures(this.directory))
    }

    /**
     * 当前启用的包是否提供指定贴图.
     */
    has(name: string) {
        return this.files().has(name)
    }

    protected getSprite(name: string) {
        const cached = this.sprites.get(name)
        if (cached) return cached
        const texture = this.files().get(name)
        if (!texture) return undefined
        const url = URL.createObjectURL(new Blob([texture.png.slice()], {type: 'image/png'}))
        this.sprites.set(name, url)
        return url
    }

    /**
     * 清空图片和文件缓存.
     */
    clear() {
        for (const url of this.sprites.values()) URL.revokeObjectURL(url)
        this.sprites.clear()
        this.textures = undefined
    }

    /**
     * 注销并释放贴图缓存.
     */
    override shutdown() {
        this.unregister?.()
        this.unregister = undefined
        this.clear()
    }
}

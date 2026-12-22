import {SpriteCache} from './SpriteCache.ts'
import type {CacheRegistry} from '../cache/CacheRegistry.ts'
import type {TexturePackManager} from './TexturePackManager.ts'

/**
 * 界面贴图缓存.
 */
export class UISpriteCache extends SpriteCache {
    constructor(registry: CacheRegistry, packs: TexturePackManager) {
        super(registry, packs, 'textures/ui')
    }

    /**
     * 按无扩展名的图片名称读取.
     */
    get(name: string) {
        return this.getSprite(name)
    }

    /**
     * 原版 128 像素九宫格贴图的边框宽度.
     */
    getBorder(name: string) {
        if (name.startsWith('panel_')) return 20
        if (name.startsWith('button_') || name.startsWith('banner_')) return 12
        if (name.startsWith('progress_')) return 4
        return 0
    }
}

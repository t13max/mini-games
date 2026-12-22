import {SpriteCache} from './SpriteCache.ts'
import type {CacheRegistry} from '../cache/CacheRegistry.ts'
import type {TexturePackManager} from './TexturePackManager.ts'

/**
 * 按道具编号读取图标.
 */
export class ItemSpriteCache extends SpriteCache {
    constructor(registry: CacheRegistry, packs: TexturePackManager) {
        super(registry, packs, 'textures/item')
    }

    /**
     * 返回数字文件名对应的道具贴图.
     */
    get(itemId: number) {
        return this.getSprite(String(itemId))
    }
}

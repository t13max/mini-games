import {OnTexturePackChangedEvent} from '../event/Events.ts'
import {ServiceBase} from '../service/ServiceBase.ts'
import type {IFileProvider} from '../io/IFileProvider.ts'
import type {SettingsManager} from '../settings/SettingsManager.ts'
import type {CacheRegistry} from '../cache/CacheRegistry.ts'
import {TexturePackInfo} from './TexturePackInfo.ts'

/**
 * 贴图原始数据及可选元数据.
 */
export interface TextureFile {
    png: Uint8Array

    meta?: Uint8Array
}
const vanillaId = 'Vanilla'

/**
 * 材质包管理器. 使用统一文件接口处理文件夹和 ZIP.
 */
export class TexturePackManager extends ServiceBase {
    private readonly packs = new Map<string, TexturePackInfo>()

    private active: string[] = []

    private readonly listeners = new Set<(event: OnTexturePackChangedEvent) => void>()

    constructor(
        private readonly settings: SettingsManager,
        private readonly cache: CacheRegistry,
        private readonly providers: readonly IFileProvider[] = []
    ) {
        super()
    }

    /**
     * 扫描可用资源并恢复用户顺序.
     */
    override initialize() {
        this.scanPacks(this.providers)
    }

    /**
     * 已扫描到的材质包.
     */
    get availablePacks() {
        return [...this.packs.values()]
    }

    /**
     * 按优先级排列的已启用材质包.
     */
    get activePacks() {
        return [...this.active]
    }

    /**
     * 先验证整组清单再替换, 重复或缺失的包不影响正在显示的资源.
     */
    scanPacks(providers: readonly IFileProvider[]) {
        const next = new Map<string, TexturePackInfo>()
        for (const provider of providers) {
            const info = new TexturePackInfo(provider)
            if (next.has(info.id)) throw Error('材质包名称重复 ' + info.id)
            next.set(info.id, info)
        }
        this.packs.clear()
        for (const [id, pack] of next) this.packs.set(id, pack)
        const saved = this.settings.texturePacks
        this.activate(saved.length ? saved : [...this.packs.keys()])
    }

    /**
     * 按优先级从高到低启用, Vanilla 始终保留.
     */
    setActivePacks(ids: readonly string[]) {
        const order = [...new Set(ids)].filter(id => id !== vanillaId && this.packs.has(id))
        this.settings.setTexturePacks(order)
        this.activate(order)
    }

    /**
     * 只使用指定材质包或恢复默认.
     */
    applySingle(id: string) {
        this.setActivePacks(!id || id === 'default' ? [] : [id])
    }

    private activate(ids: readonly string[]) {
        this.active = [...new Set([vanillaId, ...ids])].filter(id => this.packs.has(id))
        this.cache.clearAll()
        const event = new OnTexturePackChangedEvent()
        for (const listener of this.listeners) listener(event)
    }

    /**
     * 订阅材质包切换事件.
     */
    onChanged(listener: (event: OnTexturePackChangedEvent) => void) {
        this.listeners.add(listener)
        return () => {
            this.listeners.delete(listener)
        }
    }

    /**
     * 按优先级取得第一个有效贴图尺寸.
     */
    getPreferredTextureSize() {
        return this.packs.get(this.active[0] ?? '')?.textureSize ?? 64
    }

    /**
     * 低优先级先合并, 同名贴图由高优先级包覆盖. 元数据跟随所在包.
     */
    getMergedTextures(subDir: string) {
        const merged = new Map<string, TextureFile>()
        for (const id of [...this.active].reverse()) {
            const {provider} = this.packs.get(id)!
            for (const file of provider.getFiles(subDir)) {
                if (!/\.png$/i.test(file)) continue
                const path = subDir + '/' + file
                const meta = path + '.mcmeta'
                merged.set(file.slice(0, -4), {
                    png: provider.openRead(path),
                    meta: provider.exists(meta) ? provider.openRead(meta) : undefined
                })
            }
        }
        return merged
    }

    /**
     * 清理材质包与监听器.
     */
    override shutdown() {
        this.listeners.clear()
        this.packs.clear()
        this.active = []
        this.cache.clearAll()
    }
}

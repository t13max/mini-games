import {Log} from '../logging/Log.ts'
import {ServiceBase} from '../service/ServiceBase.ts'
import {SettingsData} from './SettingsData.ts'

/**
 * 宿主负责设置文件的实际存储. 设置不随存档槽位切换.
 */
export interface SettingsStorage {
    /**
     * 返回 settings.json 原文.
     */
    read(): string | null

    /**
     * 保存最新设置.
     */
    write(text: string): void
}

/**
 * 全局设置门面. 初始化时加载并应用, 修改后自动保存, 支持重置默认值.
 */
export class SettingsManager extends ServiceBase {
    private data = new SettingsData()

    private initialized = false

    private readonly listeners = new Set<() => void>()

    constructor(private readonly storage: SettingsStorage) {
        super()
    }

    /**
     * 从 JSON 加载并应用. 损坏的设置不影响启动, 保留原文件直到主动修改.
     */
    override initialize() {
        if (this.initialized) return
        this.initialized = true
        try {
            const raw = this.storage.read()
            if (raw) {
                const stored: unknown = JSON.parse(raw.replace(/^\uFEFF/, ''))
                if (!stored || typeof stored !== 'object' || Array.isArray(stored)) throw Error('设置格式错误')
                for (const key of Object.keys(this.data) as (keyof SettingsData)[]) {
                    const value = Reflect.get(stored, key)
                    if (value !== undefined) this.assign(key, value)
                }
            }
        } catch (error) {
            this.data = new SettingsData()
            Log.warning('[Settings] 读取失败, 使用默认设置 ' + String(error))
        }
        this.apply()
    }

    /**
     * 返回独立副本, 避免绕过校验修改设置.
     */
    settingsData() {
        return {...this.data, texturePacks: this.texturePacks, modOrder: this.modOrder}
    }

    /**
     * 监听设置变化, 返回取消订阅方法.
     */
    subscribe(callback: () => void) {
        this.listeners.add(callback)
        return () => {
            this.listeners.delete(callback)
        }
    }

    /**
     * 重置为默认值并保存.
     */
    reset() {
        this.save(new SettingsData())
    }

    private clamp(value: number, min: number, max: number) {
        if (!Number.isFinite(value)) throw Error('设置值必须为有限数值')
        return Math.min(max, Math.max(min, value))
    }

    private assign(key: keyof SettingsData, value: unknown) {
        const current = this.data[key]
        if (Array.isArray(current)) {
            if (!Array.isArray(value) || !value.every(item => typeof item === 'string'))
                throw Error('设置列表无效 ' + key)
            Reflect.set(this.data, key, [...value])
            return
        }
        if (typeof current !== typeof value) throw Error('设置类型无效 ' + key)
        if (typeof value === 'number') {
            if (
                !Number.isFinite(value) ||
                ((key === 'targetFrameRate' || key === 'renderDistance') && !Number.isInteger(value))
            )
                throw Error('设置数值无效 ' + key)
            switch (key) {
                case 'renderDistance':
                    this.data.renderDistance = this.clamp(value, 6, 18)
                    return
                case 'renderScale':
                    this.data.renderScale = this.clamp(value, 0.3, 1)
                    return
                case 'masterVolume':
                    this.data.masterVolume = this.clamp(value, 0, 1)
                    return
                case 'sfxVolume':
                    this.data.sfxVolume = this.clamp(value, 0, 1)
                    return
                case 'musicVolume':
                    this.data.musicVolume = this.clamp(value, 0, 1)
                    return
                case 'mouseSensitivity':
                    this.data.mouseSensitivity = this.clamp(value, 0.1, 10)
                    return
            }
        }
        Reflect.set(this.data, key, value)
    }

    private update<K extends keyof SettingsData>(key: K, value: SettingsData[K]) {
        const previous = this.data
        this.data = this.settingsData()
        try {
            this.assign(key, value)
            this.storage.write(JSON.stringify(this.data, null, 2))
        } catch (error) {
            this.data = previous
            throw error
        }
        this.apply()
    }

    private save(next: SettingsData) {
        this.storage.write(JSON.stringify(next, null, 2))
        this.data = next
        this.apply()
    }

    private apply() {
        for (const listener of this.listeners) listener()
    }

    /**
     * 解除设置监听并清除会话状态.
     */
    override shutdown() {
        this.listeners.clear()
        this.initialized = false
        this.data = new SettingsData()
    }

    /**
     * 渲染距离.
     */
    get renderDistance() {
        return this.data.renderDistance
    }

    /**
     * 更新渲染距离.
     */
    setRenderDistance(value: number) {
        this.update('renderDistance', value)
    }

    /**
     * 是否只生成视锥内内容.
     */
    get generateOnlyInFrustum() {
        return this.data.generateOnlyInFrustum
    }

    /**
     * 更新是否只生成视锥内内容.
     */
    setGenerateOnlyInFrustum(value: boolean) {
        this.update('generateOnlyInFrustum', value)
    }

    /**
     * 渲染比例.
     */
    get renderScale() {
        return this.data.renderScale
    }

    /**
     * 更新渲染比例.
     */
    setRenderScale(value: number) {
        this.update('renderScale', value)
    }

    /**
     * 目标帧率.
     */
    get targetFrameRate() {
        return this.data.targetFrameRate
    }

    /**
     * 更新目标帧率.
     */
    setTargetFrameRate(value: number) {
        this.update('targetFrameRate', value)
    }

    /**
     * 是否显示调试图表.
     */
    get debugGraphy() {
        return this.data.debugGraphy
    }

    /**
     * 更新是否显示调试图表.
     */
    setDebugGraphy(value: boolean) {
        this.update('debugGraphy', value)
    }

    /**
     * 材质包列表.
     */
    get texturePacks() {
        return [...this.data.texturePacks]
    }

    /**
     * 更新材质包列表.
     */
    setTexturePacks(value: readonly string[]) {
        this.update('texturePacks', [...value])
    }

    /**
     * 主音量.
     */
    get masterVolume() {
        return this.data.masterVolume
    }

    /**
     * 更新主音量.
     */
    setMasterVolume(value: number) {
        this.update('masterVolume', value)
    }

    /**
     * 音效音量.
     */
    get sfxVolume() {
        return this.data.sfxVolume
    }

    /**
     * 更新音效音量.
     */
    setSfxVolume(value: number) {
        this.update('sfxVolume', value)
    }

    /**
     * 音乐音量.
     */
    get musicVolume() {
        return this.data.musicVolume
    }

    /**
     * 更新音乐音量.
     */
    setMusicVolume(value: number) {
        this.update('musicVolume', value)
    }

    /**
     * Mod 加载顺序.
     */
    get modOrder() {
        return [...this.data.modOrder]
    }

    /**
     * 更新Mod 加载顺序.
     */
    setModOrder(value: readonly string[]) {
        this.update('modOrder', [...value])
    }

    /**
     * 鼠标灵敏度.
     */
    get mouseSensitivity() {
        return this.data.mouseSensitivity
    }

    /**
     * 更新鼠标灵敏度.
     */
    setMouseSensitivity(value: number) {
        this.update('mouseSensitivity', value)
    }

    /**
     * 是否反转 Y 轴.
     */
    get invertY() {
        return this.data.invertY
    }

    /**
     * 更新是否反转 Y 轴.
     */
    setInvertY(value: boolean) {
        this.update('invertY', value)
    }

    /**
     * 是否自动跳跃.
     */
    get autoJump() {
        return this.data.autoJump
    }

    /**
     * 更新是否自动跳跃.
     */
    setAutoJump(value: boolean) {
        this.update('autoJump', value)
    }

    /**
     * 是否显示帧率.
     */
    get showFps() {
        return this.data.showFps
    }

    /**
     * 更新是否显示帧率.
     */
    setShowFps(value: boolean) {
        this.update('showFps', value)
    }

    /**
     * 语言代码.
     */
    get language() {
        return this.data.language
    }

    /**
     * 更新语言代码.
     */
    setLanguage(value: string) {
        this.update('language', value)
    }
}

import * as Log from '../../framework/logging/Log.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {SettingsData} from './SettingsData.ts'

type NumericKey = {[K in keyof SettingsData]: SettingsData[K] extends number ? K : never}[keyof SettingsData]

/**
 * 设置加载和界面控件共用的数值范围.
 */
export const SETTING_RULES = {
    renderScale: {min: 0.3, max: 1},
    concealment: {min: 0, max: 1},
    targetFrameRate: {isInteger: true},
    masterVolume: {min: 0, max: 1},
    musicVolume: {min: 0, max: 1},
    sfxVolume: {min: 0, max: 1},
    mouseSensitivity: {min: 0.1, max: 10}
} satisfies Record<
    NumericKey,
    {min: number; max: number} | {isInteger: true} | {min: number; max: number; isInteger: true}
>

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
    private createDefaults = () => new SettingsData()

    private data = this.createDefaults()

    private initialized = false

    private readonly listeners = new Set<() => void>()

    private storage!: SettingsStorage

    /**
     * 绑定宿主的本地设置存储和默认值.
     */
    setStorage(storage: SettingsStorage, createDefaults = () => new SettingsData()) {
        this.createDefaults = createDefaults
        this.shutdown()
        this.storage = storage
        return this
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
                this.data = this.merge(stored)
            }
        } catch (error) {
            this.data = this.createDefaults()
            Log.warning('[Settings] 读取失败, 使用默认设置 ' + String(error))
        }
        this.apply()
    }

    /**
     * 返回独立副本, 避免绕过校验修改设置.
     */
    settingsData() {
        return {...this.data, modOrder: [...this.data.modOrder]}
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
        this.save(this.createDefaults())
    }

    private merge(changes: object) {
        const next = this.settingsData()
        for (const key of Object.keys(next) as (keyof SettingsData)[]) {
            if (!Object.hasOwn(changes, key)) continue
            const value: unknown = Reflect.get(changes, key)
            if (Array.isArray(next[key])) {
                if (!Array.isArray(value) || !value.every(item => typeof item === 'string'))
                    throw Error('设置列表无效 ' + key)
                Reflect.set(next, key, [...value])
                continue
            }
            if (typeof value !== typeof next[key]) throw Error('设置类型无效 ' + key)
            if (typeof value === 'number') {
                const rule = SETTING_RULES[key as NumericKey]
                if (!Number.isFinite(value) || ('isInteger' in rule && !Number.isInteger(value)))
                    throw Error('设置数值无效 ' + key)
                Reflect.set(next, key, 'min' in rule ? Math.min(rule.max, Math.max(rule.min, value)) : value)
            } else Reflect.set(next, key, value)
        }
        return next
    }

    /**
     * 合并并一次保存设置, 校验或写入失败时保留原值.
     */
    update(changes: Partial<SettingsData>) {
        this.save(this.merge(changes))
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
     * 解除设置监听并恢复默认值.
     */
    override shutdown() {
        this.listeners.clear()
        this.initialized = false
        this.data = this.createDefaults()
    }

    /**
     * 只读设置供渲染循环使用, 避免每帧复制.
     */
    get values(): Readonly<Omit<SettingsData, 'modOrder'>> & {readonly modOrder: readonly string[]} {
        return this.data
    }
}

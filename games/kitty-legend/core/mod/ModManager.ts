import type {ModListResp, SetModOrderReq} from '../contracts/ModContracts.ts'
import {fail, ok, type Result} from '../defines/Result.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import type {ModInfo} from './ModInfo.ts'
import {ServiceBase} from '../service/ServiceBase.ts'
import type {IMod} from './IMod.ts'
import vanilla from '../../mods/vanilla/mod.json'

/**
 * 来源只随本次装配存在, 不写入存档或清单.
 */
export const MOD_SOURCES = new WeakMap<ModManifest, {path: string; type: 'Folder' | 'Zip'}>()

/**
 * 清单可指定预编译入口或受限逻辑脚本.
 */
export type ModManifest = ModInfo & {
    entry?: string
    sdk?: 'logic.js'
}

/**
 * 可信代码 Mod 的生命周期. 注册的资源必须成对释放.
 */
export interface Mod {
    /**
     * 已通过校验的包清单.
     */
    manifest: ModManifest

    /**
     * 纯配置包没有逻辑实例.
     */
    instance?: IMod
}

/**
 * 按原版清单优先级和用户指定顺序装配, 依赖先于使用者.
 * 验证完成前不执行任何入口. 不从清单导入外部脚本.
 */
export class ModManager extends ServiceBase {
    private loaded: Mod[] = []

    private mods: Mod[] = []

    private order: string[] = []

    /**
     * 原版内容始终最先注册.
     */
    configure(mods: Mod[], order: string[] = []) {
        this.shutdown()
        this.mods = mods
        this.order = order
        return this
    }

    /**
     * 初始化并加载全部 Mod. 失败时逆序撤销已启动的入口.
     */
    override initialize() {
        if (this.loaded.length) return
        try {
            for (const mod of resolveModOrder(this.mods, this.order)) {
                this.loaded.push(mod)
                mod.instance?.initialize()
            }
        } catch (cause) {
            try {
                this.shutdown()
            } catch (cleanup) {
                throw new AggregateError([cause, cleanup], 'Mod 初始化与清理失败')
            }
            throw cause
        }
    }

    /**
     * 按 ID 或入口类型查找已加载的逻辑 Mod. 纯数据包没有入口实例.
     */
    getMod(id: string): IMod | undefined

    /**
     * 根据标识或入口类型查找已加载的扩展.
     */
    getMod<T extends IMod>(type: abstract new (...args: never[]) => T): T | undefined

    /**
     * 根据标识或入口类型查找已加载的扩展.
     */
    getMod(key: string | (abstract new (...args: never[]) => IMod)) {
        for (const {instance} of this.loaded) {
            if (
                instance &&
                (typeof key === 'string' ? instance.id.toLowerCase() === key.toLowerCase() : instance instanceof key)
            )
                return instance
        }
        return undefined
    }

    /**
     * 获取可用 Mod 的只读摘要.
     */
    getAll(): ModListResp {
        return {
            Mods: resolveModOrder(this.mods, this.order).map(({manifest}, order) => {
                const source = MOD_SOURCES.get(manifest)
                const builtIn = manifest === vanilla
                return {
                    Id: manifest.id,
                    Name: manifest.name,
                    Version: manifest.version,
                    Author: manifest.author,
                    Description: manifest.description,
                    Assembly: manifest.entry ?? manifest.sdk ?? manifest.assembly,
                    Namespace: manifest.namespace,
                    Dependencies: [...manifest.dependencies],
                    LoadOrder: manifest.loadOrder,
                    Order: order,
                    SourcePath: source?.path ?? '',
                    SourceType: source?.type ?? (builtIn ? 'BuiltIn' : 'Memory'),
                    IsLoaded: this.loaded.some(mod => mod.manifest === manifest),
                    IsBuiltIn: builtIn
                }
            })
        }
    }

    /**
     * 保存下次装配的顺序. 原版优先, 未指定的模块保持相对顺序, 依赖始终先加载.
     */
    setOrder({Ids}: SetModOrderReq, persist: (ids: string[]) => void): Result<void> {
        if (!Array.isArray(Ids) || Ids.some(id => typeof id !== 'string' || !id.trim()))
            return fail(ErrorCode.InvalidArgument, 'Mod 顺序包含空 ID')
        const keys = Ids.map(id => id.toLowerCase())
        if (new Set(keys).size !== keys.length) return fail(ErrorCode.InvalidArgument, 'Mod 顺序包含重复 ID')
        const known = new Map(
            resolveModOrder(this.mods, this.order).map(({manifest}) => [manifest.id.toLowerCase(), manifest.id])
        )
        if (keys.some(id => !known.has(id))) return fail(ErrorCode.DataNotFound, 'Mod 顺序包含不存在的 Mod')
        const order = [...new Set([vanilla.id, ...keys.map(key => known.get(key)!), ...known.values()])]
        try {
            persist([...order])
        } catch (error) {
            return fail(ErrorCode.InternalError, '保存 Mod 顺序失败: ' + String(error))
        }
        this.order = order
        return ok(undefined)
    }

    /**
     * 关闭已加载的 Mod, 单个入口失败时仍需释放其他入口.
     */
    override shutdown() {
        const failures = []
        for (const mod of this.loaded.splice(0).reverse()) {
            try {
                mod.instance?.shutdown()
            } catch (cause) {
                failures.push(cause)
            }
        }
        this.mods = []
        this.order = []
        if (failures.length) throw new AggregateError(failures, 'Mod 清理失败')
    }
}

/**
 * 先验证全部依赖和加载顺序, 供配表和逻辑共用.
 */
export function resolveModOrder(mods: readonly Mod[], order: readonly string[]) {
    const base: Mod = {manifest: vanilla}
    const known = new Map<string, Mod>()
    for (const mod of [base, ...mods]) {
        const id = mod.manifest.id.trim().toLowerCase()
        if (!id || known.has(id)) throw Error('Mod ID 为空或重复: ' + id)
        known.set(id, mod)
    }
    const pending = [...mods].sort((a, b) => a.manifest.loadOrder - b.manifest.loadOrder)
    const sequence = new Set<Mod>()
    const visiting = new Set<Mod>()
    function visit(id: string) {
        const mod = known.get(id.toLowerCase())
        if (!mod) throw Error('缺少 Mod 依赖: ' + id)
        if (visiting.has(mod)) throw Error('Mod 循环依赖: ' + id)
        if (sequence.has(mod)) return
        visiting.add(mod)
        for (const dep of mod.manifest.dependencies) visit(dep)
        visiting.delete(mod)
        sequence.add(mod)
    }
    visit('vanilla')
    for (const id of order) if (known.has(id.toLowerCase())) visit(id)
    for (const mod of pending) visit(mod.manifest.id)
    return [...sequence]
}

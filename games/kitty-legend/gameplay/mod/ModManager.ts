import {RegistryManager} from '../registry/RegistryManager.ts'
import type {CombatAssembly} from '../registry/RegistryAttributes.ts'
import type {ModInfo} from '../../framework/mod/ModInfo.ts'
import {TemplateManager, loadTablesFrom} from '../template/TemplateManager.ts'
import {ContentRegistry} from '../../framework/registry/ContentRegistry.ts'
import {combatRegistrations} from '../registry/RegistryAttributes.ts'
import type {ModListResp, SetModOrderReq} from '../contracts/ModContracts.ts'
import {fail, ok, type Result} from '../defines/Result.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import type {ModManifest} from '../../framework/mod/ModManifest.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import type {IMod} from '../../framework/mod/IMod.ts'
import vanilla from '../../mods/vanilla/mod.json'

/**
 * 来源只随本次装配存在, 不写入存档或清单.
 */
export const MOD_SOURCES = new WeakMap<ModManifest, {path: string; type: 'Folder' | 'Zip'}>()

/**
 * 按原版清单优先级和用户指定顺序装配, 依赖先于使用者.
 * 验证完成前不执行任何入口. 入口初始化失败时反序撤销.
 */
export class ModManager extends ServiceBase {
    private content?: PreparedMods

    /**
     * 绑定宿主已验证的安装包. 初始化时才发布表与创建入口.
     */
    bind(content?: PreparedMods) {
        this.content = content
    }

    private readonly loaded = new Map<ModManifest, IMod | undefined>()

    private mods: ModManifest[] = []

    private order: string[] = []

    /**
     * 原版内容始终最先注册.
     */
    configure(mods: ModManifest[], order: string[] = []) {
        this.shutdown()
        this.mods = mods
        this.order = order
        return this
    }

    /**
     * 初始化并加载全部 Mod. 失败时逆序撤销已启动的入口.
     */
    override initialize() {
        if (this.loaded.size) return
        try {
            if (this.content) {
                const {tables, index} = this.content
                const registrations = this.content.manifests.flatMap(manifest => {
                    const assembly = resolveEntry(manifest)?.combat
                    return assembly ? [{namespace: manifest.namespace, assembly}] : []
                })
                if (registrations.length) {
                    RegistryManager.inst().register(registrations)
                    Object.assign(tables, {[combatRegistrations]: registrations})
                }
                ContentRegistry.inst().activate(index)
                TemplateManager.inst().setTables(tables)
                this.mods = this.content.manifests
                this.order = this.content.manifests.map(manifest => manifest.id)
            }
            for (const manifest of resolveModOrder(this.mods, this.order)) {
                const Entry = resolveEntry(manifest)
                const instance = Entry && new Entry(manifest)
                this.loaded.set(manifest, instance)
                instance?.initialize()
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
        for (const instance of this.loaded.values()) {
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
            Mods: resolveModOrder(this.mods, this.order).map((manifest, order) => {
                const source = MOD_SOURCES.get(manifest)
                const builtIn = manifest === vanilla
                return {
                    Id: manifest.id,
                    Name: manifest.name,
                    Version: manifest.version,
                    Author: manifest.author,
                    Description: manifest.description,
                    Assembly: manifest.entry ?? manifest.assembly,
                    Namespace: manifest.namespace,
                    Dependencies: [...manifest.dependencies],
                    LoadOrder: manifest.loadOrder,
                    Order: order,
                    SourcePath: source?.path ?? '',
                    SourceType: source?.type ?? (builtIn ? 'BuiltIn' : 'Memory'),
                    IsLoaded: this.loaded.has(manifest),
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
            resolveModOrder(this.mods, this.order).map(manifest => [manifest.id.toLowerCase(), manifest.id])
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
        const instances = [...this.loaded.values()]
        this.loaded.clear()
        for (const instance of instances.reverse()) {
            try {
                instance?.shutdown()
            } catch (cause) {
                failures.push(cause)
            }
        }
        this.content = undefined
        this.mods = []
        this.order = []
        if (failures.length) throw new AggregateError(failures, 'Mod 清理失败')
    }
}

/**
 * 先验证全部依赖和加载顺序, 供配表和逻辑共用.
 */
function resolveModOrder(mods: readonly ModManifest[], order: readonly string[]) {
    const known = new Map<string, ModManifest>()
    for (const mod of [vanilla, ...mods]) {
        const id = mod.id.trim().toLowerCase()
        if (!id || known.has(id)) throw Error('Mod ID 为空或重复: ' + id)
        known.set(id, mod)
    }
    const pending = [...mods].sort((a, b) => a.loadOrder - b.loadOrder)
    const sequence = new Set<ModManifest>()
    const visiting = new Set<ModManifest>()
    function visit(id: string) {
        const mod = known.get(id.toLowerCase())
        if (!mod) throw Error('缺少 Mod 依赖: ' + id)
        if (visiting.has(mod)) throw Error('Mod 循环依赖: ' + id)
        if (sequence.has(mod)) return
        visiting.add(mod)
        for (const dep of mod.dependencies) visit(dep)
        visiting.delete(mod)
        sequence.add(mod)
    }
    visit('vanilla')
    for (const id of order) if (known.has(id.toLowerCase())) visit(id)
    for (const mod of pending) visit(mod.id)
    return [...sequence]
}

/**
 * 由宿主发现的可信入口构造函数.
 */
export interface ModConstructor {
    /**
     * 入口可选声明的战斗效果工厂.
     */
    readonly combat?: CombatAssembly

    new (manifest: ModManifest): IMod
}

/**
 * 项目内预编译入口按清单 ID 和类名登记.
 */
const entries = new Map<string, ModConstructor>()
const externalEntries = new WeakMap<ModManifest, ModConstructor>()

/**
 * 宿主登记可信的预编译入口. 返回的释放函数只移除当前登记.
 */
export function registerModEntry(id: string, entry: string, type: ModConstructor) {
    const key = id + '/' + entry
    if (!/^[a-z0-9._-]+$/i.test(id) || !entry || entries.has(key)) throw Error('代码入口无效或重复')
    entries.set(key, type)
    return () => {
        if (entries.get(key) === type) entries.delete(key)
    }
}

/**
 * 在解析阶段和创建实例前共用校验, 未知入口不能作为纯数据包静默加载.
 */
export function resolveEntry(manifest: ModManifest): ModConstructor | undefined {
    const external = externalEntries.get(manifest)
    if (external) return external
    if (manifest.entry === undefined || manifest.entry === '') return
    const entry = entries.get(manifest.id + '/' + manifest.entry)
    if (typeof manifest.entry !== 'string' || !entry) throw Error('未注册的 Mod 代码入口')
    return entry
}

/**
 * 只在安装代码包时加载编译器. 入口是受信任的 ES 模块, 与游戏共享运行环境.
 */
async function loadEntryAsync(source: string, fileName: string): Promise<ModConstructor> {
    let code = source
    if (/\.ts$/i.test(fileName)) {
        const ts = await import('typescript')
        const compiled = ts.transpileModule(source, {
            fileName,
            compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext},
            reportDiagnostics: true
        })
        const error = compiled.diagnostics?.find(row => row.category === ts.DiagnosticCategory.Error)
        if (error) throw Error(fileName + ': ' + ts.flattenDiagnosticMessageText(error.messageText, '\n'))
        code = compiled.outputText
    }
    const url = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(code)
    const module: {default?: unknown} = await import(/* @vite-ignore */ url)
    if (typeof module.default !== 'function') throw Error(fileName + ' 缺少默认导出的入口工厂')
    const Entry = module.default(await import('./ModApi.ts'))
    if (
        typeof Entry !== 'function' ||
        typeof Entry.prototype?.initialize !== 'function' ||
        typeof Entry.prototype?.shutdown !== 'function'
    ) {
        throw Error(fileName + ' 入口必须返回实现 IMod 的类')
    }
    return Entry as ModConstructor
}

/**
 * 当前扩展组合, 包含存档分组和已校验的模板.
 */
export type PreparedMods = Awaited<ReturnType<typeof prepareModsAsync>>

/**
 * 按依赖顺序解析代码入口. 配表预检失败时不执行扩展代码.
 */
export async function prepareModsAsync(packs: ModInfo[], previous: unknown, order: string[] = []) {
    const manifests = resolveModOrder(
        packs.map(pack => pack.manifest),
        order
    )
    const mods = manifests.map(({id, version, name}) => ({id, version, name}))
    const profile = JSON.stringify(mods.map(({id, version}) => [id.toLowerCase(), version]))
    const extensions = manifests.slice(1)
    const byManifest = new Map(packs.map(pack => [pack.manifest, pack]))
    const ordered = extensions.map(manifest => byManifest.get(manifest)!)
    const {tables, index} = loadTablesFrom(ordered, previous)
    for (const {manifest, source} of ordered) {
        if (source !== undefined) externalEntries.set(manifest, await loadEntryAsync(source, manifest.entry!))
    }
    return {mods, profile, manifests: extensions, tables, index}
}

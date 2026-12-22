import {vanillaTables, type GameTables} from './GameTables.ts'
import {ContentRegistry} from '../registry/ContentRegistry.ts'
import {loadTemplate} from './TemplateLoader.ts'
import type {TemplateBase} from './TemplateBase.ts'
import {resolveEntry} from '../mod/ModRegistry.ts'
import {combatRegistrations, type CombatExtensions} from '../registry/RegistryAttributes.ts'
import {ServiceBase} from '../service/ServiceBase.ts'
import {resolveModOrder} from '../mod/ModManager.ts'
import {tableSchema, templateName, templateTypes, type TemplateType} from './TemplateRegistry.ts'
import {validateCrossTableRules} from './TableValidator.ts'
import type {Tables} from './TemplateRegistry.ts'
import type {ContentMod} from '../mod/ContentMod.ts'

/**
 * 按依赖顺序叠加完整配置行. 只修改本次加载的临时索引,
 * 通过全部校验后才向图鉴, 存档和宿主发布配置.
 */
export function buildContent(base: Tables, packs: ContentMod[], previous: unknown, order: string[] = []) {
    const registry = new ContentRegistry(base, previous)
    registry.initialize()
    const sources = packs.map(pack => ({
        manifest: pack.manifest,
        tables: Array.from(pack.tables, ([name, input]) => {
            if (!Object.hasOwn(templateTypes, name)) throw Error('未知配置表 ' + name)
            const rows = loadTemplate(templateTypes[name as keyof Tables], input, true)
            for (const row of rows) registry.reserve(row.Id)
            return {name, rows}
        })
    }))
    const tables = new Map<string, Map<number, TemplateBase>>()
    function apply(name: string, rows: TemplateBase[], namespace: string) {
        const target = tables.get(name) ?? new Map<number, TemplateBase>()
        tables.set(name, target)
        const seen = new Set<number>()
        for (const source of rows) {
            const key = source.Key
                ? (source.Key.includes(':') ? source.Key : namespace + ':' + source.Key).toLowerCase()
                : ''
            const full = name.toLowerCase() + ':' + key
            const id = source.Id || registry.getOrCreate(full)
            if (source.Id) registry.registerBuiltin(key ? full : '', id)
            if (seen.has(id)) throw Error(name + ' 重复 Id ' + id)
            seen.add(id)
            source.Id = id
            source.Key = key
            target.set(id, source)
        }
    }
    for (const name of Object.keys(tableSchema) as (keyof Tables)[])
        apply(name, loadTemplate(templateTypes[name], base[name]), 'game')
    const manifests = resolveModOrder(sources, order).map(mod => mod.manifest)
    for (const manifest of manifests) {
        const source = sources.find(row => row.manifest === manifest)
        if (!source) continue
        for (const {name, rows} of source.tables) apply(name, rows, manifest.namespace)
    }
    const result = Object.fromEntries(Array.from(tables, ([name, rows]) => [name, [...rows.values()]])) as Tables
    validateCrossTableRules(result)
    // 先解析所有依赖, 再将可信入口绑定至本次快照. 不改变表头和存档协议.
    const registrations = manifests.slice(1).flatMap(manifest => {
        const assembly = resolveEntry(manifest)?.combat
        return assembly ? [{namespace: manifest.namespace, assembly}] : []
    })
    const extensions: CombatExtensions = registrations.length ? {[combatRegistrations]: registrations} : {}
    const snapshot: Tables = Object.assign(result, extensions)
    const mods = manifests.map(({id, version, name}) => ({id, version, name}))
    const profile = JSON.stringify(mods.map(({id, version}) => [id.toLowerCase(), version]))
    return {
        tables: snapshot,
        mods,
        manifests: manifests.slice(1),
        profile,
        entries: registry.snapshot(),
        keys: registry.getActiveMappings()
    }
}

/**
 * 当前生效的配置表和 Mod 内容键.
 */
export class TemplateManager extends ServiceBase {
    private active: GameTables = vanillaTables

    private keys?: ReadonlyMap<string, number>

    /**
     * 当前生效的玩法配置.
     */
    get tables() {
        return this.active
    }

    /**
     * 切换配置时同步替换生效的内容键.
     */
    setTables(tables: GameTables = vanillaTables, keys?: ReadonlyMap<string, number>) {
        this.active = tables
        this.keys = keys
    }

    /**
     * 按主键查询, 保留具体表的字段类型.
     */
    get<T extends TemplateType>(type: T, id: number): InstanceType<T> | undefined {
        return this.getAll(type).find(row => row.Id === id)
    }

    /**
     * 按原版加载顺序返回表内全部配置.
     */
    getAll<T extends TemplateType>(type: T): ReadonlyArray<InstanceType<T>> {
        const name = templateName(type)
        const rows = (this.active as Partial<Tables>)[name]
        if (!rows) throw Error('配置表尚未加载 ' + name)
        return rows as unknown as ReadonlyArray<InstanceType<T>>
    }

    /**
     * 判断给定模板主键是否存在.
     */
    has<T extends TemplateType>(type: T, id: number) {
        return this.get(type, id) !== undefined
    }

    /**
     * 通过完整的命名空间和 Key 查询配置.
     */
    getByKey<T extends TemplateType>(type: T, key: string) {
        const id = this.keys?.get((templateName(type) + ':' + key).toLowerCase())
        return id === undefined ? undefined : this.get(type, id)
    }

    /**
     * 清理索引并恢复原版配置.
     */
    override shutdown() {
        this.setTables()
    }
}

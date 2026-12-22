import {ContentRegistry} from '../registry/ContentRegistry.ts'
import {templateTypes, type TemplateInstance} from './Templates.ts'
import {resolveEntry} from '../mod/ModRegistry.ts'
import {combatRegistrations, type CombatExtensions} from '../registry/RegistryAttributes.ts'
import {ServiceBase} from '../service/ServiceBase.ts'
import {readContent} from '../mod/ContentMod.ts'
import type {IFileProvider} from '../io/IFileProvider.ts'
import {ModManager} from '../mod/ModManager.ts'
import {tableSchema} from '../config/TableSchema.ts'
import {validateCrossTableRules, isTableValue} from '../config/TableValidator.ts'
import type {Tables} from '../config/TableSchema.ts'
import type {ContentMod} from '../mod/ContentMod.ts'

type Row = Record<string, unknown> & {Id: number; Key: string}

function checkRows(name: string, input: unknown): Row[] {
    if (!Array.isArray(input)) throw Error(name + ' 必须是数组')
    const schema = tableSchema[name as keyof Tables]
    if (!Object.hasOwn(tableSchema, name)) throw Error('未知配置表 ' + name)
    return input.map((entry, index) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw Error(name + ' 行格式无效')
        const row = {Id: 0, Key: '', ...entry}
        for (const [field, type] of Object.entries(schema)) {
            if (!isTableValue(row[field], type)) throw Error(name + '[' + index + '].' + field + ' 缺失或类型错误')
        }
        for (const key of Object.keys(row)) if (!Object.hasOwn(schema, key)) throw Error(name + ' 未知字段 ' + key)
        if (row.Id < 0 || (!row.Id && !row.Key.trim())) throw Error(name + ' 需要正整数 Id 或稳定 Key')
        return row
    })
}

/**
 * 按依赖顺序叠加完整配置行. 只修改本次加载的临时索引,
 * 通过全部校验后才向图鉴, 存档和宿主发布配置.
 */
function buildContent(base: Tables, packs: ContentMod[], previous: unknown, order: string[] = []) {
    const registry = new ContentRegistry(base, previous)
    registry.initialize()
    const sources = packs.map(pack => ({
        manifest: pack.manifest,
        tables: Array.from(pack.tables, ([name, input]) => {
            const rows = checkRows(name, input)
            for (const row of rows) registry.reserve(row.Id)
            return {name, rows}
        })
    }))
    const tables = new Map<string, Map<number, Row>>()
    function apply(name: string, rows: Row[], namespace: string) {
        const target = tables.get(name) ?? new Map<number, Row>()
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
            const type = templateTypes[name as keyof Tables]
            const template = Object.assign(new type(), source, {Id: id, Key: key})
            const error = template.check()
            if (error) throw Error(error + ': ' + id)
            target.set(id, template)
        }
    }
    for (const name of Object.keys(tableSchema) as (keyof Tables)[]) apply(name, base[name], 'game')
    const manager = new ModManager(sources, order)
    const manifests = manager.resolveOrder().map(mod => mod.manifest)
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
 * 配置表管理器. 先用临时快照检查所有行和跨表引用, 成功后再切换当前版本.
 */
export class TemplateManager extends ServiceBase {
    private snapshot?: ReturnType<typeof buildContent>

    private readonly providers: IFileProvider[] = []

    private readonly index = new Map<keyof Tables, Map<number, {readonly Id: number; readonly Key: string}>>()

    private readonly listeners = new Set<() => void>()

    constructor(
        private readonly base: Tables,
        private readonly packs: ContentMod[] = [],
        private previous: unknown = {},
        private readonly order: string[] = []
    ) {
        super()
    }

    /**
     * 当前可用的配置快照.
     */
    get content() {
        if (!this.snapshot) throw Error('配置尚未初始化')
        return this.snapshot
    }

    /**
     * 首次加载原版内容和启用的 Mod.
     */
    override initialize() {
        if (!this.snapshot) this.reload()
    }

    /**
     * 追加配置来源. 校验失败时保留原快照.
     */
    loadTablesFrom(provider: IFileProvider) {
        const sources = [...this.providers, provider]
        this.publish(sources)
    }

    /**
     * 重新读取注册的来源并原子替换配置.
     */
    reload() {
        this.publish(this.providers)
    }

    private publish(sources: IFileProvider[]) {
        const packs = [...this.packs, ...sources.map(readContent)]
        const next = buildContent(this.base, packs, this.previous, this.order)
        this.providers.splice(0, this.providers.length, ...sources)
        this.snapshot = next
        this.previous = next.entries
        this.index.clear()
        for (const listener of [...this.listeners]) listener()
    }

    /**
     * 注册重载完成通知, 返回取消注册函数.
     */
    onReloaded(listener: () => void) {
        this.listeners.add(listener)
        return () => {
            this.listeners.delete(listener)
        }
    }

    /**
     * 按主键查询, 保留具体表的字段类型.
     */
    get<K extends keyof Tables>(name: K, id: number): TemplateInstance<K> | undefined {
        let rows = this.index.get(name)
        if (!rows) {
            rows = new Map()
            for (const row of this.content.tables[name]) rows.set(row.Id, row)
            this.index.set(name, rows)
        }
        return rows.get(id) as TemplateInstance<K> | undefined
    }

    /**
     * 按原版加载顺序返回表内全部配置.
     */
    getAll<K extends keyof Tables>(name: K): ReadonlyArray<TemplateInstance<K>> {
        return this.content.tables[name] as unknown as ReadonlyArray<TemplateInstance<K>>
    }

    /**
     * 判断给定模板主键是否存在.
     */
    has<K extends keyof Tables>(name: K, id: number) {
        return this.get(name, id) !== undefined
    }

    /**
     * 通过完整的命名空间和 Key 查询配置.
     */
    getByKey<K extends keyof Tables>(name: K, key: string) {
        const id = this.content.keys.get((name + ':' + key).toLowerCase())
        return id === undefined ? undefined : this.get(name, id)
    }

    /**
     * 释放本上下文的表索引和监听者.
     */
    override shutdown() {
        this.snapshot = undefined
        this.providers.length = 0
        this.index.clear()
        this.listeners.clear()
    }
}

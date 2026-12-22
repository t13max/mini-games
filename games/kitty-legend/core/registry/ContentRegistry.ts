import {ServiceBase} from '../service/ServiceBase.ts'
import type {Tables} from '../template/TemplateRegistry.ts'
import {isTableValue} from '../template/TableValidator.ts'

/**
 * 内容注册表. 表名和完整 Key 共同决定稳定 ID, 卸载内容后不回收编号.
 */
export class ContentRegistry extends ServiceBase {
    /**
     * 原版自动分配的 Mod 编号起点.
     */
    static readonly MOD_ID_START = 10000

    private readonly active = new Map<string, number>()

    private entries = new Map<string, number>()

    private reserved = new Set<number>()

    private owners = new Map<number, string>()

    private nextModId = ContentRegistry.MOD_ID_START

    /**
     * 先预留原版和所有显式 ID, 再恢复历史分配.
     */
    constructor(private readonly base: Tables, private readonly previous: unknown) {
        super()
    }

    /**
     * 先校验历史自动编号, 恢复时不将已卸载的内容发布为可用配置.
     */
    override initialize() {
        this.shutdown()
        const {base, previous} = this
        for (const rows of Object.values(base)) for (const row of rows) this.reserve(row.Id)
        if (!previous || Array.isArray(previous) || typeof previous !== 'object') throw Error('内容 ID 映射损坏')
        for (const [key, id] of Object.entries(previous)) {
            if (
                !isTableValue(id, 'int') ||
                id < ContentRegistry.MOD_ID_START ||
                this.reserved.has(id) ||
                key !== key.toLowerCase() ||
                !key.includes(':')
            ) {
                throw Error('内容 ID 无效或冲突: ' + key)
            }
            this.entries.set(key, id)
            this.owners.set(id, key)
            this.reserve(id)
        }
    }

    /**
     * 显式编号不能被后续新增行自动占用.
     */
    reserve(id: number) {
        if (id > 0) {
            this.reserved.add(id)
            this.nextModId = Math.max(this.nextModId, id + 1)
        }
    }

    /**
     * 新包不能把历史自动分配的 ID 改作另一个用途.
     */
    checkAssignment(key: string, id: number) {
        const owner = this.owners.get(id)
        if ((owner && owner !== key) || (this.entries.has(key) && this.entries.get(key) !== id)) {
            throw Error('历史内容 ID 冲突: ' + key)
        }
    }

    /**
     * 同一个 Key 始终返回相同编号.
     */
    getOrCreate(key: string) {
        if (!key) return -1
        key = key.toLowerCase()
        const existing = this.find(key)
        if (existing > 0) {
            this.active.set(key, existing)
            return existing
        }
        if (this.nextModId > 0x7fffffff) throw Error('内容 ID 已耗尽')
        const id = this.nextModId++
        this.entries.set(key, id)
        this.active.set(key, id)
        this.owners.set(id, key)
        this.reserved.add(id)
        return id
    }

    /**
     * 登记原版或 Mod 配置显式声明的键. 不同表允许重复使用显式编号.
     */
    registerBuiltin(key: string, id: number) {
        key = key.toLowerCase()
        this.checkAssignment(key, id)
        this.reserve(id)
        if (!key) return
        const existing = this.active.get(key)
        if (existing !== undefined && existing !== id) throw Error('内容 Key 冲突 ' + key)
        this.active.set(key, id)
    }

    /**
     * 查询完整键对应的稳定编号, 包括已卸载内容保留的编号.
     */
    find(key: string) {
        const normalized = key.toLowerCase()
        return this.active.get(normalized) ?? this.entries.get(normalized) ?? -1
    }

    /**
     * 获取本次装配生效的键. 未加载的历史编号不允许命中其他配置.
     */
    getActiveMappings(): ReadonlyMap<string, number> {
        return new Map(this.active)
    }

    /**
     * 获取包括历史分配和原版键在内的全部映射.
     */
    getAllMappings(): ReadonlyMap<string, number> {
        return new Map([...this.entries, ...this.active])
    }

    /**
     * 原子替换外部权威映射. 先在独立索引中检查大小写冲突和编号范围.
     */
    applyServerMappings(mappings: Readonly<Record<string, number>>) {
        const next = new Map<string, number>()
        for (const [key, id] of Object.entries(mappings)) {
            const normalized = key.toLowerCase()
            if (!normalized || next.has(normalized) || !isTableValue(id, 'int') || id <= 0)
                throw Error('内容 ID 无效或冲突: ' + key)
            next.set(normalized, id)
        }
        this.shutdown()
        for (const [key, id] of next) this.registerBuiltin(key, id)
    }

    /**
     * 清理当前上下文. 持久化由宿主在配置整体校验成功后提交.
     */
    override shutdown() {
        this.active.clear()
        this.entries.clear()
        this.owners.clear()
        this.reserved.clear()
        this.nextModId = ContentRegistry.MOD_ID_START
    }

    /**
     * 返回可持久化快照.
     */
    snapshot() {
        return Object.fromEntries(this.entries)
    }
}

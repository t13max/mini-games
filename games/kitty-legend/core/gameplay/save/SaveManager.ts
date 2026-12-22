import {getInventory} from '../inventory/InventoryManager.ts'
import {getFormation} from '../formation/FormationManager.ts'
import {OnSaveDataChangedEvent, OnRewardReceivedEvent} from '../../event/Events.ts'
import type {
    SaveResp,
    WriteSaveReq,
    ImportSaveReq,
    DeleteSaveReq,
    LoadSaveReq,
    CreateSaveReq
} from '../../contracts/SaveContracts.ts'
import type {RewardInfo} from '../../contracts/RewardContracts.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {ServiceBase} from '../../service/ServiceBase.ts'
import {gameplay, releaseGameplay} from '../../service/GameplayService.ts'
import {DataManager} from '../../data/DataManager.ts'
import type {Result} from '../../service/Result.ts'
import type {SaveData} from '../../data/Datas.ts'
import {ShopManager, getShop} from '../shop/ShopManager.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {GameEventBus} from '../../event/GameEventBus.ts'
import {readSlots} from './SaveCodec.ts'
import {vanillaTables, type GameTables} from '../../template/GameTables.ts'

/**
 * CLI 与网页分别提供存档读写和秒级时间源.
 */
export interface SaveHost {
    /**
     * 读取未校验的存档数据.
     */
    load(): unknown

    /**
     * 写入已校验的存档快照.
     */
    save(data: unknown): void

    /**
     * 获取当前时间戳.
     */
    now(): number
}

/**
 * 管理按名称隔离的存档. 持久化成功后再切换当前快照, 写入失败不发布事件.
 */
export class SaveManager extends ServiceBase {
    private readonly tables: GameTables

    private slots: SaveData[]

    private readonly host: SaveHost

    private readonly data: DataManager

    private writing = false

    /**
     * 选择开局角色的可取消事件和提交后的角色与奖励通知.
     */
    readonly events = new GameEventBus()

    /**
     * 初始化存档目录, 未创建的默认槽位不触发写入.
     */
    constructor(host: SaveHost, name = 'Cli', tables: GameTables = vanillaTables) {
        super()
        this.tables = tables
        this.host = host
        this.slots = readSlots(host.load(), tables)
        this.data = new DataManager(tables, () => host.now())
        const current = this.slots.find(row => row.Name === name)
        if (current) this.data.setCurrent(current)
    }

    /**
     * 初始化当前会话的数据管理器.
     */
    override initialize() {
        this.data.initialize()
    }

    /**
     * 保存脏数据并释放存档会话.
     */
    override shutdown() {
        this.flush()
        for (const slot of this.slots) releaseGameplay(slot, this.tables)
        this.data.shutdown()
    }

    /**
     * 关闭前写入脏存档.
     */
    flush() {
        if (this.current && this.data.dirty) this.saveCurrentData()
    }

    /**
     * 写入当前存档.
     */
    writeCurrent(_req: WriteSaveReq = {}): Result<string> {
        if (this.writing) return {success: false, errorCode: ErrorCode.InvalidState, message: '正在保存'}
        if (!this.current) return {success: false, errorCode: ErrorCode.DataNotFound, message: '请先创建或加载存档'}
        this.writing = true
        try {
            this.saveCurrentData()
            return {success: true, data: this.current.Name}
        } finally {
            this.writing = false
        }
    }

    private saveCurrentData() {
        this.host.save({slots: this.slots})
        this.data.markSaved()
    }

    /**
     * 获取全部存档摘要, 最近更新的存档在前.
     */
    getAll() {
        return this.slots
            .map(row => ({name: row.Name, seed: row.Seed, createAt: row.CreateAt, updateAt: row.UpdateAt}))
            .sort((a, b) => b.updateAt - a.updateAt)
    }

    /**
     * 获取当前存档快照.
     */
    getCurrent() {
        const snapshot = this.getSnapshot()
        if (!snapshot) return undefined
        const {Name, Seed, Unlimited, Tower, Daily, PlayerProgress} = snapshot
        const {StarterSelected, StarterUnitId, GiftPackOrders, RechargeOrders} = PlayerProgress
        return {
            Name,
            Seed,
            Unlimited,
            Units: Object.values(snapshot.UnitMap),
            Equips: Object.values(snapshot.EquipMap),
            Accessories: Object.values(snapshot.AccessoryMap),
            Inventory: getInventory(snapshot),
            Shop: getShop(snapshot.Shop, this.tables),
            Formations: Object.values(snapshot.FormationMap).map(row => getFormation(row)),
            Dungeons: Object.values(snapshot.DungeonMap),
            DrawPools: Object.entries(snapshot.Draw.PoolMap).map(([id, progress]) => ({
                PoolId: Number(id),
                ...progress
            })),
            Tower,
            Daily,
            PlayerProgress: {StarterSelected, StarterUnitId},
            GiftPacks: {Orders: GiftPackOrders},
            Recharges: {Orders: RechargeOrders}
        } satisfies SaveResp
    }

    /**
     * 复制当前存档, 供原版协议映射使用. 外部修改不会写回存档.
     */
    getSnapshot() {
        return this.current && structuredClone(this.current)
    }

    /**
     * 导出单个原版 JSON 存档. 不包含其他槽位和本机设置.
     */
    exportSave(): Result<string> {
        if (!this.current) return {success: false, errorCode: ErrorCode.DataNotFound, message: '请先创建或加载存档'}
        return {success: true, data: JSON.stringify(this.current, null, 2)}
    }

    /**
     * 导入原版存档. 校验版本和全部关联后再写入, 不允许覆盖同名槽位.
     */
    importSave({json}: ImportSaveReq): Result<string> {
        if (this.writing) return {success: false, errorCode: ErrorCode.InvalidState, message: '正在保存'}
        let slot: SaveData
        try {
            const raw: unknown = JSON.parse(json.replace(/^\uFEFF/, ''))
            slot = readSlots({slots: [raw]}, this.tables)[0]!
        } catch (error) {
            return {
                success: false,
                errorCode: ErrorCode.InvalidArgument,
                message: error instanceof Error ? error.message : '存档内容无效'
            }
        }
        if (this.slots.some(row => row.Name === slot.Name))
            return {success: false, errorCode: ErrorCode.InvalidState, message: '同名存档已经存在'}
        this.writing = true
        try {
            if (!Object.keys(slot.Shop.ProductMap).length) gameplay(slot, this.tables, ShopManager).refreshData()
            this.commit(slot)
            return {success: true, data: slot.Name}
        } finally {
            this.writing = false
        }
    }

    /**
     * 删除指定存档. 宿主写入成功后再解除当前槽位的绑定.
     */
    delete({name}: DeleteSaveReq): Result<string> {
        if (this.writing) return {success: false, errorCode: ErrorCode.InvalidState, message: '正在保存'}
        const target = this.slots.find(row => row.Name === name)
        if (!target) return {success: false, errorCode: ErrorCode.DataNotFound, message: '存档不存在'}
        this.writing = true
        try {
            const slots = this.slots.filter(row => row !== target)
            this.host.save({slots})
            this.slots = slots
            releaseGameplay(target, this.tables)
            if (this.current === target) this.data.shutdown()
            this.events.on(new OnSaveDataChangedEvent(name))
            return {success: true, data: name}
        } finally {
            this.writing = false
        }
    }

    private get current() {
        return this.data.current
    }

    private commit(next: SaveData) {
        const slots = this.slots.filter(row => row.Name !== next.Name).concat(next)
        this.host.save({slots})
        const replaced = this.slots.find(row => row.Name === next.Name)
        if (replaced) releaseGameplay(replaced, this.tables)
        this.slots = slots
        this.data.setCurrent(next)
        this.events.on(new OnSaveDataChangedEvent(next.Name))
    }

    /**
     * 列出已创建的存档.
     */
    list() {
        return this.slots.map(({Name, Seed}) => ({name: Name, seed: Seed}))
    }

    /**
     * 创建并写入新存档. 不允许同名覆盖.
     */
    create({name, seed}: CreateSaveReq): Result<string> {
        if (!name.trim() || (seed | 0) !== seed)
            return {success: false, errorCode: ErrorCode.InvalidArgument, message: '名称或种子无效'}
        if (this.writing || this.slots.some(row => row.Name === name))
            return {success: false, errorCode: ErrorCode.InvalidState, message: '存档忙或同名存档已经存在'}
        this.writing = true
        try {
            const next = this.data.executeIsolated(undefined, () => this.data.createNew(name, seed))
            this.commit(next)
        } finally {
            this.writing = false
        }
        return {success: true, data: name}
    }

    /**
     * 加载指定存档并设为当前存档.
     */
    load({name}: LoadSaveReq): Result<string> {
        if (this.writing) return {success: false, errorCode: ErrorCode.InvalidState, message: '正在保存'}
        return this.loadData(name)
    }

    private loadData(name: string): Result<string> {
        const slot = this.slots.find(row => row.Name === name)
        if (!slot) return {success: false, errorCode: ErrorCode.DataNotFound, message: '存档不存在'}
        if (!Object.keys(slot.Shop.ProductMap).length) {
            const next = structuredClone(slot)
            gameplay(next, this.tables, ShopManager).refreshData()
            this.writing = true
            try {
                this.commit(next)
            } finally {
                this.writing = false
            }
        } else this.data.setCurrent(slot)
        return {success: true, data: name}
    }

    /**
     * 只在回调内读取当前存档, 返回独立的展示数据.
     */
    query<T>(read: (save: SaveData) => T) {
        return this.current && read(this.current)
    }

    /**
     * 在隔离副本上执行业务变更. 持久化成功后才发布奖励与提交事件.
     */
    mutate<T = string>(
        apply: (next: SaveData, now: number) => Result<T> & {reward?: RewardInfo | undefined; rewards?: RewardInfo[]},
        committed?: (data: T) => void
    ): Result<T> {
        const save = this.current
        if (!save) return {success: false, errorCode: ErrorCode.DataNotFound, message: '请先创建或加载存档'}
        if (this.writing) return {success: false, errorCode: ErrorCode.InvalidState, message: '正在保存'}
        this.writing = true
        const next = structuredClone(save)
        try {
            const now = this.host.now()
            const result = this.data.executeIsolated(next, () => {
                const response = apply(next, now)
                if (response.success) {
                    EquipmentManager.validateEquipment(next, this.tables)
                    this.data.markDirty(now)
                }
                return response
            })
            if (!result.success) return result
            this.commit(next)
            for (const reward of result.rewards ?? []) this.events.on(new OnRewardReceivedEvent(reward))
            if (result.reward) this.events.on(new OnRewardReceivedEvent(result.reward))
            committed?.(result.data)
            return result
        } finally {
            if (this.current !== next) releaseGameplay(next, this.tables)
            this.writing = false
        }
    }
}

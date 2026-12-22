import {ShopManager, getShop} from '../shop/ShopManager.ts'
import {TemplateManager} from '../../template/TemplateManager.ts'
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
import {DataManager} from '../../data/DataManager.ts'
import type {Result} from '../../defines/Result.ts'
import type {SaveData} from '../../data/Datas.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {GameEventBus} from '../../event/GameEventBus.ts'
import {createNew, readSlots} from './SaveCodec.ts'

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
    private slots: SaveData[] = []

    private storage?: SaveHost

    private get host() {
        if (!this.storage) throw Error('尚未打开存档目录')
        return this.storage
    }

    private writing = false

    /**
     * 从宿主读取最新存档目录. 切档只替换当前数据.
     */
    open(host: SaveHost, name = 'Cli') {
        const slots = readSlots(host.load(), TemplateManager.inst().tables)
        this.storage = host
        this.slots = slots
        DataManager.inst().setCurrent(slots.find(row => row.Name === name))
        return this
    }

    /**
     * 释放仅在本次读写期间有效的存储回调.
     */
    releaseStorage() {
        this.storage = undefined
    }

    /**
     * 关闭游戏时释放存档目录.
     */
    override shutdown() {
        this.releaseStorage()
        this.slots = []
    }

    /**
     * 写入当前存档.
     */
    writeCurrent(_req: WriteSaveReq = {}): Result<string> {
        if (this.writing) return {success: false, errorCode: ErrorCode.InvalidState, message: '正在保存'}
        if (!this.current) return {success: false, errorCode: ErrorCode.DataNotFound, message: '请先创建或加载存档'}
        this.writing = true
        try {
            this.host.save({slots: this.slots})
            return {success: true, data: this.current.Name}
        } finally {
            this.writing = false
        }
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
            Shop: getShop(snapshot.Shop, TemplateManager.inst().tables),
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
            slot = readSlots({slots: [raw]}, TemplateManager.inst().tables)[0]!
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
            if (!Object.keys(slot.Shop.ProductMap).length)
                DataManager.inst().executeIsolated(slot, () => ShopManager.inst().refreshData())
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
            if (this.current === target) DataManager.inst().setCurrent(undefined)
            GameEventBus.inst().on(new OnSaveDataChangedEvent(name))
            return {success: true, data: name}
        } finally {
            this.writing = false
        }
    }

    private get current() {
        return DataManager.inst().current
    }

    private commit(next: SaveData) {
        const slots = this.slots.filter(row => row.Name !== next.Name).concat(next)
        this.host.save({slots})
        this.slots = slots
        DataManager.inst().setCurrent(next)
        GameEventBus.inst().on(new OnSaveDataChangedEvent(next.Name))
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
            const next = createNew(name, seed, this.host.now(), TemplateManager.inst().tables)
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
            DataManager.inst().executeIsolated(next, () => ShopManager.inst().refreshData())
            this.writing = true
            try {
                this.commit(next)
            } finally {
                this.writing = false
            }
        } else DataManager.inst().setCurrent(slot)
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
    mutate<T = string, Extra = unknown>(
        apply: (now: number) => Result<T> & Extra & {reward?: RewardInfo | undefined; rewards?: RewardInfo[]},
        committed?: (data: T) => void
    ): Extract<Result<T>, {success: false}> | (Result<T> & Extra) {
        const save = this.current
        if (!save) return {success: false, errorCode: ErrorCode.DataNotFound, message: '请先创建或加载存档'}
        if (this.writing) return {success: false, errorCode: ErrorCode.InvalidState, message: '正在保存'}
        this.writing = true
        try {
            const next = structuredClone(save)
            const now = this.host.now()
            const result = DataManager.inst().executeIsolated(next, () => {
                const response = apply(now)
                if (response.success) {
                    EquipmentManager.validateEquipment(next, TemplateManager.inst().tables)
                    next.UpdateAt = now
                }
                return response
            })
            if (!result.success) return result
            this.commit(next)
            for (const reward of result.rewards ?? []) GameEventBus.inst().on(new OnRewardReceivedEvent(reward))
            if (result.reward) GameEventBus.inst().on(new OnRewardReceivedEvent(result.reward))
            committed?.(result.data)
            return result
        } finally {
            this.writing = false
        }
    }
}

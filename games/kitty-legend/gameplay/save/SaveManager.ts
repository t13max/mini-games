import {SAVE_VERSION} from '../defines/Constants.ts'
import {UnitStage} from '../defines/Enums.ts'
import {getVanillaTables, TemplateManager} from '../template/TemplateManager.ts'
import {DailyManager} from '../daily/DailyManager.ts'
import type {SaveData, GiftPackOrderData, RechargeOrderData} from '../data/Datas.ts'
import type {Tables} from '../template/Templates.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import {ShopManager, getShop} from '../shop/ShopManager.ts'
import {getInventory} from '../inventory/InventoryManager.ts'
import {FormationManager} from '../formation/FormationManager.ts'
import {OnSaveDataChangedEvent, OnRewardReceivedEvent} from '../event/Events.ts'
import type {
    SaveResp,
    WriteSaveReq,
    ImportSaveReq,
    DeleteSaveReq,
    LoadSaveReq,
    CreateSaveReq
} from '../contracts/SaveContracts.ts'
import type {RewardInfo} from '../contracts/RewardContracts.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {DataManager} from '../data/DataManager.ts'
import type {Result} from '../defines/Result.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {GameEventBus} from '../event/GameEventBus.ts'

type OrderData = GiftPackOrderData | RechargeOrderData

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
 * 管理存档槽位和当前存档的写入. 写入失败时恢复数据, 不发布事件.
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
        const slots = this.readSlots(host.load(), TemplateManager.inst().tables)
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
            Formations: Object.values(snapshot.FormationMap).map(row => FormationManager.inst().toResp(row)),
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
            slot = this.readSlots({slots: [raw]}, TemplateManager.inst().tables)[0]!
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
            if (!Object.keys(slot.Shop.ProductMap).length) ShopManager.inst().refreshData(slot)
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
            const next = this.createNew(name, seed, this.host.now(), TemplateManager.inst().tables)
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
            ShopManager.inst().refreshData(next)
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
     * 直接修改当前存档, 提交前失败时恢复原数据. 持久化成功后才发布奖励与提交事件.
     */
    mutate<T = string, Extra = unknown>(
        apply: (
            now: number
        ) => Extract<Result<T>, {success: false}> | (Result<T> & Extra & {reward?: RewardInfo; rewards?: RewardInfo[]}),
        committed?: (data: T) => void
    ): Extract<Result<T>, {success: false}> | (Result<T> & Extra) {
        const save = this.current
        if (!save) return {success: false, errorCode: ErrorCode.DataNotFound, message: '请先创建或加载存档'}
        if (this.writing) return {success: false, errorCode: ErrorCode.InvalidState, message: '正在保存'}
        const backup = structuredClone(save)
        let isSaved = false
        this.writing = true
        try {
            const now = this.host.now()
            const result = apply(now)
            if (!result.success) return result
            EquipmentManager.validateEquipment(save, TemplateManager.inst().tables)
            save.UpdateAt = now
            this.host.save({slots: this.slots})
            isSaved = true
            GameEventBus.inst().on(new OnSaveDataChangedEvent(save.Name))
            for (const reward of result.rewards ?? []) GameEventBus.inst().on(new OnRewardReceivedEvent(reward))
            if (result.reward) GameEventBus.inst().on(new OnRewardReceivedEvent(result.reward))
            committed?.(result.data)
            return result
        } finally {
            // 通知在写入后执行, 监听器异常不能撤销已落盘的变更.
            if (!isSaved) Object.assign(save, backup)
            this.writing = false
        }
    }

    /**
     * 创建原版 v4 内存存档. 时间戳由宿主按秒提供.
     * 初次刷新商店消耗全局随机序列, 不计入每日主动刷新.
     */
    createNew(name: string, seed: number, now: number, tables: Tables = getVanillaTables()): SaveData {
        const random = new RandomUtils(seed)
        const productMap = ShopManager.inst().buildProducts(random, tables.ProductTemplate)
        return {
            Version: SAVE_VERSION,
            Name: name,
            Seed: seed,
            RandomCount: random.count,
            NextInstanceId: 1,
            CreateAt: now,
            UpdateAt: now,
            Unlimited: false,
            Endless: false,
            ChargeMoney: false,
            DrawPoolId: 10001,
            UnitMap: {},
            EquipMap: {},
            AccessoryMap: {},
            ItemMap: {},
            FormationMap: {},
            DungeonMap: {},
            DungeonBattleMap: {},
            Shop: {
                RefreshCount: 1,
                DailyRefreshCount: 0,
                RollCount: 1,
                ProductMap: productMap,
                DailyBuyCountMap: {}
            },
            Draw: {
                PoolMap: {}
            },
            Tower: {
                Level: 1,
                NodeIds: [],
                SelectedNodeIds: [],
                FirstClearedNodeIds: []
            },
            Daily: {Day: 1, Stamina: DailyManager.dailyStamina, SignedDays: []},
            PlayerProgress: {
                StarterSelected: false,
                StarterUnitId: 0,
                NextOrderId: 1,
                GiftPackOrders: [],
                RechargeOrders: []
            }
        }
    }

    private isRecord(value: unknown): value is Record<string, unknown> {
        return !!value && typeof value === 'object' && !Array.isArray(value)
    }

    /**
     * 在激活任何槽位前验证整个容器, 防止将损坏或不兼容的数据覆盖为新档.
     */
    readSlots(value: unknown, tables: Tables = getVanillaTables()): SaveData[] {
        const {UnitTemplate: units, ItemTemplate: items, ProductTemplate: products} = tables
        if (value === null) return []
        if (!this.isRecord(value) || !Array.isArray(value.slots) || Object.keys(value).length !== 1)
            throw Error('存档容器无效')
        const names = new Set<string>()
        return value.slots.map((row: unknown) => {
            if (!this.isRecord(row) || row.Version !== SAVE_VERSION) throw Error('存档版本不匹配')
            const save = row as SaveData & Record<string, unknown>
            if (typeof save.Name !== 'string' || !save.Name.trim() || names.has(save.Name))
                throw Error('存档名称无效或重复')
            names.add(save.Name)
            if (
                (save.Seed | 0) !== save.Seed ||
                !Number.isSafeInteger(save.RandomCount) ||
                save.RandomCount < 0 ||
                save.RandomCount > 0x7fffffff ||
                !Number.isSafeInteger(save.NextInstanceId) ||
                save.NextInstanceId < 1 ||
                save.NextInstanceId > 0x7fffffff ||
                ![save.CreateAt, save.UpdateAt, save.Daily?.Day, save.Daily?.Stamina].every(Number.isSafeInteger) ||
                ![
                    save.UnitMap,
                    save.ItemMap,
                    save.EquipMap,
                    save.AccessoryMap,
                    save.FormationMap,
                    save.DungeonMap,
                    save.DungeonBattleMap,
                    save.Draw?.PoolMap,
                    save.Tower,
                    save.Shop?.ProductMap,
                    save.PlayerProgress
                ].every(this.isRecord)
            ) {
                throw Error('存档数据不完整')
            }
            if (
                ![save.Unlimited, save.Endless, save.ChargeMoney].every(flag => typeof flag === 'boolean') ||
                ![
                    save.DrawPoolId,
                    save.Shop.RollCount,
                    save.Shop.RefreshCount,
                    save.Shop.DailyRefreshCount,
                    save.Tower.Level,
                    save.PlayerProgress.NextOrderId
                ].every(Number.isSafeInteger) ||
                ![
                    save.Tower.NodeIds,
                    save.Tower.SelectedNodeIds,
                    save.Tower.FirstClearedNodeIds,
                    save.Daily.SignedDays,
                    save.PlayerProgress.GiftPackOrders,
                    save.PlayerProgress.RechargeOrders
                ].every(Array.isArray) ||
                !this.isRecord(save.Shop.DailyBuyCountMap)
            )
                throw Error('存档进度不完整')
            // 原版 GM 允许独立设置保底计数和总次数, 也允许回退游戏日并保留已签日期.
            for (const [id, pool] of Object.entries(save.Draw.PoolMap)) {
                if (
                    !tables.DrawPoolTemplate.some(row => String(row.Id) === id) ||
                    ![pool.TotalCount, pool.FourStarPityCount, pool.FiveStarPityCount].every(
                        n => Number.isInteger(n) && n >= 0 && n <= 0x7fffffff
                    )
                ) {
                    throw Error('抽卡进度无效')
                }
            }
            // 开局角色可能已用于合成. 领取记录保留历史编号, 不能再次领取.
            const progress = save.PlayerProgress
            // 礼包和模拟充值共用一条订单序列. 旧订单只保存商品编号, 不依赖当前在售列表.
            const ids = new Set<number>()
            function validateOrder(order: OrderData, templateId: number) {
                if (
                    !Number.isSafeInteger(order.OrderId) ||
                    order.OrderId < 1 ||
                    order.OrderId >= progress.NextOrderId ||
                    ids.has(order.OrderId) ||
                    !Number.isSafeInteger(order.CreateAt) ||
                    order.CreateAt < 0 ||
                    !Number.isSafeInteger(templateId) ||
                    templateId <= 0
                )
                    throw Error('存档订单无效')
                ids.add(order.OrderId)
            }
            for (const order of progress.GiftPackOrders) validateOrder(order, order.GiftPackId)
            for (const order of progress.RechargeOrders) validateOrder(order, order.RechargeId)
            if (progress.NextOrderId !== ids.size + 1 || progress.NextOrderId > 0x7fffffff)
                throw Error('存档订单序号无效')
            if (
                typeof progress.StarterSelected !== 'boolean' ||
                (progress.StarterSelected
                    ? !Number.isSafeInteger(progress.StarterUnitId) ||
                      progress.StarterUnitId <= 0 ||
                      progress.StarterUnitId >= save.NextInstanceId
                    : progress.StarterUnitId !== 0)
            )
                throw Error('开局状态无效')
            for (const [id, unit] of Object.entries(save.UnitMap)) {
                if (
                    !Number.isSafeInteger(unit.Id) ||
                    unit.Id < 1 ||
                    String(unit.Id) !== id ||
                    unit.Id >= save.NextInstanceId ||
                    ![unit.Stage, unit.Quality, unit.Constellation, unit.DuplicateCount].every(
                        n => Number.isInteger(n) && n >= 0
                    ) ||
                    unit.Stage > UnitStage.Awakened ||
                    unit.Constellation > 6 ||
                    !Number.isSafeInteger(unit.Level) ||
                    unit.Level < 1 ||
                    !units.some(u => u.Id === unit.TemplateId)
                )
                    throw Error('存档单位无效')
            }
            EquipmentManager.validateEquipment(save, tables)
            for (const [type, formation] of Object.entries(save.FormationMap)) {
                if (String(formation.Type) !== type || !Array.isArray(formation.Teams)) throw Error('存档阵容无效')
                const used = new Set<number>()
                const teams = new Set<number>()
                const limit = tables.FormationTemplate.find(row => row.Type === formation.Type)?.MaxUnits ?? 5
                for (const team of formation.Teams) {
                    if (![1, 2, 3].includes(team.TeamIndex) || teams.has(team.TeamIndex))
                        throw Error('存档队伍序号无效')
                    teams.add(team.TeamIndex)
                    if (
                        !this.isRecord(team.UnitIdMap) ||
                        Object.keys(team.UnitIdMap).some(key => !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= limit)
                    )
                        throw Error('存档队伍无效')
                    for (const unitId of Object.values(team.UnitIdMap)) {
                        if (!Number.isSafeInteger(unitId) || !save.UnitMap[unitId] || used.has(unitId))
                            throw Error('存档阵容单位无效')
                        used.add(unitId)
                    }
                }
            }
            for (const [id, count] of Object.entries(save.ItemMap)) {
                if (!items.some(item => item.Id === Number(id)) || !Number.isSafeInteger(count) || count < 0)
                    throw Error('存档背包无效')
            }
            const {Day, Stamina, SignedDays} = save.Daily
            if (
                Day < 1 ||
                Stamina < 0 ||
                new Set(SignedDays).size !== SignedDays.length ||
                SignedDays.some(
                    day => !Number.isSafeInteger(day) || day < 1 || !tables.SignInTemplate.some(row => row.Day === day)
                )
            )
                throw Error('存档签到进度无效')
            for (const [id, count] of Object.entries(save.Shop.DailyBuyCountMap)) {
                if (
                    !Number.isSafeInteger(count) ||
                    count < 0 ||
                    !products.some(row => row.Id === Number(id) && count <= row.DailyBuyLimit)
                ) {
                    throw Error('存档商品购买次数无效')
                }
            }
            for (const [id, product] of Object.entries(save.Shop.ProductMap)) {
                if (
                    Number(id) !== product.Index ||
                    typeof product.Lock !== 'boolean' ||
                    !Number.isSafeInteger(product.Count) ||
                    product.Count < 0 ||
                    !Number.isSafeInteger(product.PriceRate) ||
                    product.PriceRate <= 0 ||
                    !products.some(row => row.Id === product.TemplateId && row.Slot === product.Index)
                ) {
                    throw Error('存档商品无效')
                }
            }
            return save
        })
    }
}

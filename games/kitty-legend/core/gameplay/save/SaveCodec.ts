import {DailyManager} from '../daily/DailyManager.ts'
import type {SaveData, GiftPackOrderData, RechargeOrderData} from '../../data/Datas.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {vanillaTables, type GameTables} from '../../template/GameTables.ts'
import {RandomUtils} from '../../random/RandomUtils.ts'
import {buildProducts} from '../shop/ProductGenerator.ts'

type OrderData = GiftPackOrderData | RechargeOrderData

/**
 * 创建原版 v4 内存存档. 时间戳由宿主按秒提供.
 * 初次刷新商店消耗全局随机序列, 不计入每日主动刷新.
 */
export function createNew(name: string, seed: number, now: number, tables: GameTables = vanillaTables): SaveData {
    const random = new RandomUtils(seed)
    const productMap = buildProducts(random, tables.ProductTemplate)
    return {
        Version: 4,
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

function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * 在激活任何槽位前验证整个容器, 防止将损坏或不兼容的数据覆盖为新档.
 */
export function readSlots(value: unknown, tables: GameTables = vanillaTables): SaveData[] {
    const {UnitTemplate: units, ItemTemplate: items, ProductTemplate: products} = tables
    if (value === null) return []
    if (!isRecord(value) || !Array.isArray(value.slots) || Object.keys(value).length !== 1) throw Error('存档容器无效')
    const names = new Set<string>()
    return value.slots.map((row: unknown) => {
        if (!isRecord(row) || row.Version !== 4) throw Error('存档版本不匹配')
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
            ].every(isRecord)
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
            !isRecord(save.Shop.DailyBuyCountMap)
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
        if (progress.NextOrderId !== ids.size + 1 || progress.NextOrderId > 0x7fffffff) throw Error('存档订单序号无效')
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
                unit.Stage > 2 ||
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
                if (![1, 2, 3].includes(team.TeamIndex) || teams.has(team.TeamIndex)) throw Error('存档队伍序号无效')
                teams.add(team.TeamIndex)
                if (
                    !isRecord(team.UnitIdMap) ||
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

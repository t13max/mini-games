import {getGameOverview} from '../core/gameplay/player/GameOverviewQuery.ts'
import {SaveManager} from '../core/gameplay/save/SaveManager.ts'
import {GmManager} from '../core/gameplay/gm/GmManager.ts'
import {getShop} from '../core/gameplay/shop/ShopManager.ts'
import {getInventory} from '../core/gameplay/inventory/InventoryManager.ts'
import {getFormation} from '../core/gameplay/formation/FormationManager.ts'
import type {AdvanceDayResp, DailyResp} from '../core/contracts/DailyContracts.ts'
import type {UnitListResp} from '../core/contracts/UnitContracts.ts'
import type {EquipListResp, AccessoryListResp} from '../core/contracts/EquipmentContracts.ts'
import type {ItemResp, UseItemResp} from '../core/contracts/InventoryContracts.ts'
import type {SaveListResp} from '../core/contracts/SaveContracts.ts'
import type {GetGmCommandsResp} from '../core/contracts/GmContracts.ts'
import type {DrawProgressResp} from '../core/contracts/DrawContracts.ts'
import type {TowerResp} from '../core/contracts/TowerContracts.ts'
import type {DungeonProgressResp} from '../core/contracts/DungeonContracts.ts'
import type {StarterUnitsResp, PlayerOverviewResp, PlayerProgressResp} from '../core/contracts/PlayerContracts.ts'
import {vanillaTables, type GameTables} from '../core/template/GameTables.ts'

/**
 * 将命令结果映射到原版 CLI 的 JSON 协议. 纯文本和 JSON 共用同一次玩法调用.
 */
export function commandResponse(
    args: string[],

    start: number,
    tables: GameTables = vanillaTables
) {
    const [group, action, key, value] = args
    const id = Number(key)
    const success = {Success: true}
    if (group === 'save' && action === 'list') {
        return {
            Saves: SaveManager.inst()
                .getAll()
                .map(({name: Name, updateAt: UpdateAt, createAt: CreateAt}) => ({Name, UpdateAt, CreateAt}))
        } satisfies SaveListResp
    }
    if (group === 'gm' && action === 'list') {
        return {
            Commands: GmManager.inst()
                .getCommands()
                .map(({command: Command, alias: Alias, usage: Usage, description: Description}) => ({
                    Command,
                    Alias,
                    Usage,
                    Description
                }))
        } satisfies GetGmCommandsResp
    }
    if (group === 'save') {
        if (action === 'delete' || action === 'export') return success
        return SaveManager.inst().getCurrent() ?? success
    }
    const data = SaveManager.inst().getSnapshot()
    if (group === 'starter' && action === 'list') {
        return {
            Selected: data?.PlayerProgress.StarterSelected ?? false,
            SelectedUnitId: data?.PlayerProgress.StarterUnitId ?? 0,
            UnitTemplateIds: tables.StarterUnitTemplate.map(row => row.UnitId)
        } satisfies StarterUnitsResp
    }
    if (!data) return success
    const {UnitMap, EquipMap, AccessoryMap, Daily, PlayerProgress} = data
    switch (group) {
        case 'starter':
            return UnitMap[PlayerProgress.StarterUnitId]
        case 'player': {
            if (action === 'overview') {
                const current = getGameOverview()!
                return {
                    Name: current.name,
                    AvatarUnitTemplateId: current.avatarUnitTemplateId,
                    UnitCount: current.unitCount,
                    Power: current.power
                } satisfies PlayerOverviewResp
            }
            const {StarterSelected, StarterUnitId} = PlayerProgress
            return {StarterSelected, StarterUnitId} satisfies PlayerProgressResp
        }
        case 'unit':
            if (action === 'list') return {Units: Object.values(UnitMap)} satisfies UnitListResp
            if (action === 'create') return Object.values(UnitMap).filter(row => row.Id >= start)
            return UnitMap[id] ?? success
        case 'equip':
            if (action === 'list') return {Equips: Object.values(EquipMap)} satisfies EquipListResp
            if (action === 'create' || action === 'preset')
                return Object.values(EquipMap).filter(row => row.Id >= start)
            return action === 'enhance' ? EquipMap[id] : success
        case 'accessory':
            if (action === 'list') return {Accessories: Object.values(AccessoryMap)} satisfies AccessoryListResp
            return action === 'create' ? Object.values(AccessoryMap).filter(row => row.Id >= start) : success
        case 'inventory': {
            if (action === 'list') return getInventory(data)
            const Count = data.ItemMap[id] ?? 0
            return action === 'use'
                ? ({ItemId: id, RemainCount: Count, Stamina: Daily.Stamina} satisfies UseItemResp)
                : ({ItemId: id, Count} satisfies ItemResp)
        }
        case 'formation': {
            if (action === 'set') return success
            const formation = getFormation(data.FormationMap[id]!, Number(value ?? 1))
            return action === 'units'
                ? {Units: Object.values(formation.PositionUnitMap).map(unitId => UnitMap[unitId])}
                : formation
        }
        case 'promote': {
            if (action === 'compose') return UnitMap[start]
            return UnitMap[id]
        }
        case 'shop':
            return getShop(data.Shop, tables)
        case 'daily':
            return action === 'next'
                ? ({Daily, Shop: getShop(data.Shop, tables)} satisfies AdvanceDayResp)
                : (Daily satisfies DailyResp)
        case 'tower':
            return data.Tower satisfies TowerResp
        case 'dungeon':
            return data.DungeonMap[id] satisfies DungeonProgressResp | undefined
        case 'draw': {
            const PoolId = id || data.DrawPoolId
            return {
                PoolId,
                ...(data.Draw.PoolMap[PoolId] ?? {TotalCount: 0, FourStarPityCount: 0, FiveStarPityCount: 0})
            } satisfies DrawProgressResp
        }
        default:
            return success
    }
}

import {gameplay} from '../../service/GameplayService.ts'
import {DrawManager} from '../draw/DrawManager.ts'
import {ItemUseType} from '../../defines/GameplayEnums.ts'
import {TowerManager} from '../tower/TowerManager.ts'
import {getOrders} from '../shop/PurchaseQuery.ts'
import {ShopManager} from '../shop/ShopManager.ts'
import {UnitManager} from '../unit/UnitManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import type {PlayerManager} from './PlayerManager.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {SaveData} from '../../data/Datas.ts'

/**
 * 从同一存档快照汇总角色, 背包, 商店和冒险进度. 查询不修改存档.
 */
export function getGameOverview(save: SaveData, tables: GameTables, player: PlayerManager) {
    const {ItemTemplate: items} = tables

    return {
        ...gameplay(save, tables, EquipmentManager).getEquipment(),
        ...player.getOverview(save),
        ...player.getProgress(save),
        seed: save.Seed,
        day: save.Daily.Day,
        stamina: save.Daily.Stamina,
        orders: getOrders(save, tables),
        towerLevel: save.Tower.Level,
        tower: gameplay(save, tables, TowerManager).get(),
        dungeons: structuredClone(save.DungeonMap),
        formations: Object.keys(save.FormationMap).length,
        units: gameplay(save, tables, UnitManager)
            .getAll()
            .map(unit => ({
                ...unit,
                power: player.getUnitPower(save.UnitMap[unit.id]!)
            })),
        teams: Object.values(save.FormationMap).flatMap(row =>
            row.Teams.map(team => ({
                type: row.Type,
                index: team.TeamIndex,
                positions: {...team.UnitIdMap}
            }))
        ),
        poolId: save.DrawPoolId,
        pools: tables.DrawPoolTemplate.map(pool => {
            return {name: pool.Name, ...gameplay(save, tables, DrawManager).getProgress({poolId: pool.Id})}
        }),
        items: gameplay(save, tables, InventoryManager)
            .getAll()
            .map(({ItemId: id, Count: count}) => {
                const item = items.find(row => row.Id === Number(id))!
                return {id: item.Id, name: item.Name, count, usable: item.UseType === ItemUseType.Stamina}
            }),
        ...gameplay(save, tables, ShopManager).get()
    }
}

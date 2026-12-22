import {UnitManager} from '../unit/UnitManager.ts'
import {TowerManager} from '../tower/TowerManager.ts'
import {ShopManager} from '../shop/ShopManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {DrawManager} from '../draw/DrawManager.ts'
import {TemplateManager} from '../../template/TemplateManager.ts'
import {DataManager} from '../../data/DataManager.ts'
import {ItemUseType} from '../../defines/GameplayEnums.ts'
import {getOrders} from '../shop/PurchaseQuery.ts'
import {PlayerManager} from './PlayerManager.ts'

/**
 * 从同一存档快照汇总角色, 背包, 商店和冒险进度. 查询不修改存档.
 */
export function getGameOverview() {
    if (!DataManager.inst().current) return
    const player = PlayerManager.inst()
    const save = DataManager.inst().save
    const tables = TemplateManager.inst().tables
    const {ItemTemplate: items} = tables

    return {
        ...EquipmentManager.inst().getEquipment(),
        ...player.getOverview(save),
        ...player.getProgress(save),
        seed: save.Seed,
        day: save.Daily.Day,
        stamina: save.Daily.Stamina,
        orders: getOrders(),
        towerLevel: save.Tower.Level,
        tower: TowerManager.inst().get(),
        dungeons: structuredClone(save.DungeonMap),
        formations: Object.keys(save.FormationMap).length,
        units: UnitManager.inst()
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
            return {name: pool.Name, ...DrawManager.inst().getProgress({poolId: pool.Id})}
        }),
        items: InventoryManager.inst()
            .getAll()
            .map(({ItemId: id, Count: count}) => {
                const item = items.find(row => row.Id === Number(id))!
                return {id: item.Id, name: item.Name, count, usable: item.UseType === ItemUseType.Stamina}
            }),
        ...ShopManager.inst().get()
    }
}

/**
 * 供展示层读取的当前玩家和玩法进度.
 */
export type GameOverview = NonNullable<ReturnType<typeof getGameOverview>>

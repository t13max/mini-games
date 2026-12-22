import {InventoryAction} from '../../defines/GameplayActions.ts'
import type {GetItemReq, InventoryReq} from '../../contracts/InventoryContracts.ts'
import {gameplay} from '../../service/GameplayService.ts'
import type {Result} from '../../service/Result.ts'
import {InventoryManager} from './InventoryManager.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {SaveManager} from '../save/SaveManager.ts'

/**
 * 道具和装备操作. 多个玩法管理器使用同一存档事务.
 */
export class InventoryService {
    constructor(private readonly saves: SaveManager, private readonly tables: GameTables) {}

    /**
     * 查询指定道具数量. 库存耗尽后仍可以查询道具名称.
     */
    getItem({itemId}: GetItemReq) {
        return this.saves.query(save => {
            const item = this.tables.ItemTemplate.find(row => row.Id === itemId)
            return {
                id: itemId,
                name: item?.Name ?? '',
                count: gameplay(save, this.tables, InventoryManager).getCount(itemId)
            }
        })
    }

    /**
     * 操作当前槽位的装备, 饰品和道具. 宿主写入失败时保留原快照.
     */
    changeInventory(req: InventoryReq): Result<string> {
        return this.saves.mutate(next =>
            req.action === InventoryAction.AddItem ||
            req.action === InventoryAction.UseItem ||
            req.action === InventoryAction.ConsumeItem
                ? gameplay(next, this.tables, InventoryManager).changeItem(req)
                : gameplay(next, this.tables, EquipmentManager).changeEquipment(req)
        )
    }
}

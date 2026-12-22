import type {FormationData, SaveData} from '../data/Datas.ts'
import type {FormationResp} from '../contracts/FormationContracts.ts'
import type {InventoryResp} from '../contracts/InventoryContracts.ts'

/**
 * 将存档中的资产转换成对外响应. 调用方传入隔离的存档快照.
 */
export class AssetRespMapper {
    /**
     * 映射多队站位并保留当前队伍的位置表.
     */
    static formation(data: FormationData, teamIndex = 1): FormationResp {
        const Teams = data.Teams.map(({TeamIndex, UnitIdMap}) => ({TeamIndex, PositionUnitMap: UnitIdMap}))
        return {
            Type: data.Type,
            PositionUnitMap: Teams.find(team => team.TeamIndex === teamIndex)?.PositionUnitMap ?? {},
            Teams
        }
    }

    /**
     * 将背包字典转换为道具列表.
     */
    static inventory(data: SaveData): InventoryResp {
        return {Items: Object.entries(data.ItemMap).map(([id, Count]) => ({ItemId: Number(id), Count}))}
    }
}

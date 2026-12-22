import {TemplateManager} from '../../template/TemplateManager.ts'
import type {GetUnitReq} from '../../contracts/UnitContracts.ts'
import type {GetTeamLoadoutReq} from '../../contracts/FormationContracts.ts'
import {buildLoadout} from '../../combat/CombatLoadout.ts'
import {SaveManager} from '../save/SaveManager.ts'

/**
 * 将角色穿戴的实际词条转换为本场独占的负编号预设, 保留强化前的基础值.
 */
export function getLoadout({unitId}: GetUnitReq) {
    return SaveManager.inst().query(save => {
        const unit = save.UnitMap[unitId]
        if (!unit) return undefined
        return buildLoadout(save, unit)
    })
}

/**
 * 按保存的槽位生成试战快照. 跳过空位时保留每个角色原来的出场坐标.
 */
export function getTeamLoadout({type, teamIndex}: GetTeamLoadoutReq) {
    return SaveManager.inst().query(save => {
        const team = save.FormationMap[type]?.Teams.find(row => row.TeamIndex === teamIndex)
        const rule = TemplateManager.inst().tables.FormationTemplate.find(row => row.Type === type)
        if (!team || !rule || !Object.keys(team.UnitIdMap).length) return undefined
        const members = Object.entries(team.UnitIdMap).map(([slot, unitId]) => {
            const member = getLoadout({unitId})
            const position = rule.AttackerPositions[Number(slot)]
            if (!member || !position) throw Error('阵容角色或位置无效')
            member.hero.Position = position
            return member
        })
        return {type, members}
    })
}

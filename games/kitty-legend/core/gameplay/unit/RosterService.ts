import type {ConvertDuplicateUnitResp} from '../../contracts/PromotionContracts.ts'
import {RosterAction} from '../../defines/GameplayActions.ts'
import {FormationManager} from '../formation/FormationManager.ts'
import {PromotionManager} from '../promotion/PromotionManager.ts'
import type {DrawResp} from '../../contracts/DrawContracts.ts'
import type {GetUnitReq, RosterReq} from '../../contracts/UnitContracts.ts'
import type {GetTeamLoadoutReq} from '../../contracts/FormationContracts.ts'
import {gameplay} from '../../service/GameplayService.ts'
import {DrawManager} from '../draw/DrawManager.ts'
import type {Result} from '../../service/Result.ts'
import {buildLoadout} from '../../combat/CombatLoadout.ts'
import {UnitManager} from './UnitManager.ts'
import type {GameTables} from '../../template/GameTables.ts'
import type {SaveManager} from '../save/SaveManager.ts'

/**
 * 角色养成, 编队及试战阵容. 多个玩法管理器使用同一存档事务.
 */
export class RosterService {
    constructor(private readonly saves: SaveManager, private readonly tables: GameTables) {}

    /**
     * 将角色穿戴的实际词条转换为本场独占的负编号预设, 保留强化前的基础值.
     */
    getLoadout({unitId}: GetUnitReq) {
        return this.saves.query(save => {
            const unit = save.UnitMap[unitId]
            if (!unit) return undefined
            return buildLoadout(save, unit)
        })
    }

    /**
     * 按保存的槽位生成试战快照. 跳过空位时保留每个角色原来的出场坐标.
     */
    getTeamLoadout({type, teamIndex}: GetTeamLoadoutReq) {
        return this.saves.query(save => {
            const team = save.FormationMap[type]?.Teams.find(row => row.TeamIndex === teamIndex)
            const rule = this.tables.FormationTemplate.find(row => row.Type === type)
            if (!team || !rule || !Object.keys(team.UnitIdMap).length) return undefined
            const members = Object.entries(team.UnitIdMap).map(([slot, unitId]) => {
                const member = this.getLoadout({unitId})
                const position = rule.AttackerPositions[Number(slot)]
                if (!member || !position) throw Error('阵容角色或位置无效')
                member.hero.Position = position
                return member
            })
            return {type, members}
        })
    }

    /**
     * 同一事务内完成召唤, 角色养成或布阵. 失败时丢弃整个事务副本, 不推进随机序列.
     */
    changeRoster(req: RosterReq): Result<string> & {response?: DrawResp; conversion?: ConvertDuplicateUnitResp} {
        return this.saves.mutate(next => {
            switch (req.action) {
                case RosterAction.Draw:
                    return gameplay(next, this.tables, DrawManager).draw(req)
                case RosterAction.Formation:
                    return gameplay(next, this.tables, FormationManager).set(req)
                case RosterAction.CreateUnit:
                    return gameplay(next, this.tables, UnitManager).create(req)
                case RosterAction.RemoveUnit:
                    return gameplay(next, this.tables, UnitManager).remove(req)
                case RosterAction.Compose:
                    return gameplay(next, this.tables, PromotionManager).compose(req)
                case RosterAction.Level:
                    return gameplay(next, this.tables, PromotionManager).levelUp(req)
                case RosterAction.Stage:
                    return gameplay(next, this.tables, PromotionManager).advanceStage(req)
                case RosterAction.Quality:
                    return gameplay(next, this.tables, PromotionManager).upgradeQuality(req)
                case RosterAction.Constellation:
                    return gameplay(next, this.tables, PromotionManager).upgradeConstellation(req)
                case RosterAction.Duplicate:
                    return gameplay(next, this.tables, PromotionManager).setDuplicate(req)
                case RosterAction.Convert:
                    return gameplay(next, this.tables, PromotionManager).convertDuplicate(req)
            }
        })
    }
}

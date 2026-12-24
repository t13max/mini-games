import {TemplateManager} from '../template/TemplateManager.ts'
import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import {PromotionManager} from '../promotion/PromotionManager.ts'
import {PlayerManager} from '../player/PlayerManager.ts'
import {UnitTemplate} from '../template/Templates.ts'
import type {UnitData, FormationData} from '../data/Datas.ts'
import {fail, type Result} from '../defines/Result.ts'
import type {SetFormationReq, GetFormationReq, FormationResp} from '../contracts/FormationContracts.ts'

/**
 * 布阵管理器. 读取本次操作使用的存档快照.
 */
export class FormationManager extends ServiceBase {

    /**
     * 获取指定玩法的全部队伍.
     */
    get({type, teamIndex}: GetFormationReq): Result<FormationResp> {
        const data = this.getData(type)
        if (!data) return {success: false, errorCode: ErrorCode.DataNotFound, message: '尚未设置布阵'}
        return {success: true, data: this.toResp(data, teamIndex)}
    }

    /**
     * 获取指定队伍内按位置排序的单位.
     */
    getUnits({type, teamIndex}: GetFormationReq) {
        const result = this.getUnitData(type, teamIndex)
        if (!result.success) return result
        return {
            success: true as const,
            data: result.data.map(row => PromotionManager.inst().describeUnit(row, TemplateManager.inst().tables))
        }
    }

    /**
     * 重排当前队, 优先两个前排和一个辅助, 其余按战力补齐. 不动同玩法其他队伍.
     */
    recommend({type, teamIndex = 1}: GetFormationReq): Result<string> {
        const templates = TemplateManager.inst()
        const limit = templates.tables.FormationTemplate.find(row => row.Type === type)?.MaxUnits
        if (!limit || ![1, 2, 3].includes(teamIndex)) return fail(ErrorCode.InvalidArgument, '玩法或队伍序号无效')
        const occupied = new Set(
            this.getData(type)?.Teams.flatMap(team =>
                team.TeamIndex === teamIndex ? [] : Object.values(team.UnitIdMap)
            )
        )
        const available = Object.values(DataManager.inst().save.UnitMap)
            .filter(unit => !occupied.has(unit.Id))
            .map(unit => ({
                id: unit.Id,
                role: templates.get(UnitTemplate, unit.TemplateId)!.Role,
                power: PlayerManager.inst().getUnitPower(unit)
            }))
            .sort((a, b) => b.power - a.power || a.id - b.id)
        if (!available.length) return fail(ErrorCode.InvalidState, '没有可上阵的角色')
        const ids: number[] = []
        const take = (...roles: string[]) => {
            const index = available.findIndex(unit => roles.includes(unit.role))
            if (index >= 0 && ids.length < limit) ids.push(available.splice(index, 1)[0]!.id)
        }
        take('Tank', 'Warrior')
        take('Tank', 'Warrior', 'Assassin')
        take('Marksman', 'Mage')
        take('Support')
        ids.push(...available.slice(0, limit - ids.length).map(unit => unit.id))
        return this.set({type, teamIndex, positions: Object.fromEntries(ids.entries())})
    }

    /**
     * 保存指定玩法的一支完整队伍.
     */
    set(req: SetFormationReq): Result<string> {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const {type, teamIndex, positions} = req
        if (!Number.isSafeInteger(type) || ![1, 2, 3].includes(teamIndex))
            return fail(ErrorCode.InvalidArgument, '队伍序号必须在 1 到 3 之间')
        const limit = tables.FormationTemplate.find(row => row.Type === type)?.MaxUnits ?? 5
        const ids = Object.values(positions)
        if (ids.length > limit) return fail(ErrorCode.InvalidArgument, '上阵单位数量非法')
        if (Object.keys(positions).some(key => !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= limit))
            return fail(ErrorCode.InvalidArgument, '布阵位置超出允许范围')
        if (new Set(ids).size !== ids.length) return fail(ErrorCode.InvalidArgument, '同一单位不能在队内重复上阵')
        if (ids.some(id => !Number.isSafeInteger(id) || !save.UnitMap[id]))
            return fail(ErrorCode.DataNotFound, '布阵中存在无效单位')
        const teams = (save.FormationMap[type]?.Teams ?? []).filter(team => team.TeamIndex !== teamIndex)
        if (teams.some(team => Object.values(team.UnitIdMap).some(id => ids.includes(id))))
            return fail(ErrorCode.InvalidArgument, '同一单位不能重复编入多支队伍')
        if (ids.length) teams.push({TeamIndex: teamIndex, UnitIdMap: {...positions}})
        save.FormationMap[type] = {Type: type, Teams: teams.sort((a, b) => a.TeamIndex - b.TeamIndex)}
        return {success: true, data: (ids.length ? '已保存第 ' : '已清空第 ') + teamIndex + ' 队'}
    }

    /**
     * 读取当前存档的阵容数据.
     */
    getData(type: number) {
        return DataManager.inst().save.FormationMap[type]
    }

    /**
     * 连续战斗队伍按槽位排序. 原版正式战斗按队员顺序依次分配出生点.
     */
    getUnitData(type: number, teamIndex = 1): Result<UnitData[]> {
        const team = this.getData(type)?.Teams.find(value => value.TeamIndex === teamIndex)
        if (!team || !Object.keys(team.UnitIdMap).length) {
            return {success: false, errorCode: ErrorCode.InvalidState, message: '尚未设置布阵'}
        }
        const units: UnitData[] = []
        for (const id of Object.values(team.UnitIdMap)) {
            const unit = DataManager.inst().save.UnitMap[id]
            if (!unit) return {success: false, errorCode: ErrorCode.DataNotFound, message: '布阵数据已经失效'}
            units.push(unit)
        }
        return {success: true, data: units}
    }

    /**
     * 跨队检查上阵角色, 装备和饰品, 同一实例只允许出战一次.
     */
    getTeamUnitData(type: number, teamCount: number, formationLimit: number): Result<UnitData[][]> {
        if (teamCount < 1 || teamCount > 3) return fail(ErrorCode.InvalidState, '连续战斗队伍数量必须在 1 到 3 之间')
        const teams: UnitData[][] = []
        const unitIds = new Set<number>()
        const equipIds = new Set<number>()
        const accessoryIds = new Set<number>()
        for (let teamIndex = 1; teamIndex <= teamCount; teamIndex++) {
            const result = this.getUnitData(type, teamIndex)
            if (!result.success) return {...result, message: '第 ' + teamIndex + ' 队尚未完成布阵'}
            if (result.data.length > formationLimit)
                return fail(ErrorCode.InvalidState, '第 ' + teamIndex + ' 队上阵数量超过 ' + formationLimit)
            for (const unit of result.data) {
                if (unitIds.has(unit.Id)) return fail(ErrorCode.InvalidState, '同一单位不能参加多场连续战斗')
                unitIds.add(unit.Id)
                for (const equipId of Object.values(unit.EquipIdMap)) {
                    if (equipIds.has(equipId)) return fail(ErrorCode.InvalidState, '连续战斗队伍存在重复装备实例')
                    equipIds.add(equipId)
                }
                for (const accessoryId of unit.AccessoryIds) {
                    if (accessoryIds.has(accessoryId))
                        return fail(ErrorCode.InvalidState, '连续战斗队伍存在重复饰品实例')
                    accessoryIds.add(accessoryId)
                }
            }
            teams.push(result.data)
        }
        return {success: true, data: teams}
    }

    /**
     * 映射多队站位并保留当前队伍的位置表.
     */
    toResp(data: FormationData, teamIndex = 1): FormationResp {
        const Teams = data.Teams.map(({TeamIndex, UnitIdMap}) => ({TeamIndex, PositionUnitMap: {...UnitIdMap}}))
        return {
            Type: data.Type,
            PositionUnitMap: Teams.find(team => team.TeamIndex === teamIndex)?.PositionUnitMap ?? {},
            Teams
        }
    }
}

import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {TemplateManager} from '../../template/TemplateManager.ts'
import {DataManager} from '../../data/DataManager.ts'
import {ServiceBase} from '../../service/ServiceBase.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {nextInstanceId} from '../save/InstanceId.ts'
import {fail, ok} from '../../defines/Result.ts'
import type {GetUnitReq, RemoveUnitReq, CreateUnitReq} from '../../contracts/UnitContracts.ts'
import {describeUnit} from '../promotion/PromotionRules.ts'

/**
 * 玩家单位管理器.
 */
export class UnitManager extends ServiceBase {

    /**
     * 获取全部单位.
     */
    getAll() {
        return Object.values(DataManager.inst().save.UnitMap).map(row =>
            describeUnit(row, TemplateManager.inst().tables)
        )
    }

    /**
     * 获取指定单位.
     */
    get({unitId}: GetUnitReq) {
        const unit = this.getData(unitId)
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        return {success: true as const, data: describeUnit(unit, TemplateManager.inst().tables)}
    }

    /**
     * 按实例编号获取角色数据.
     */
    getData(unitId: number) {
        return Number.isSafeInteger(unitId) ? DataManager.inst().save.UnitMap[unitId] : undefined
    }

    /**
     * 创建并持有单位实例.
     */
    create(req: CreateUnitReq) {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        if (!tables.UnitTemplate.some(row => row.Id === req.templateId))
            return fail(ErrorCode.TemplateNotFound, '单位模板不存在')
        const start = save.NextInstanceId
        if (!Number.isInteger(req.count) || req.count < 1 || req.count + start > 0x7fffffff)
            return fail(ErrorCode.InvalidArgument, '创建数量无效')
        for (let i = 0; i < req.count; i++) this.createData(req.templateId)
        return ok('已创建角色 #' + start + (req.count > 1 ? ' ～ #' + (save.NextInstanceId - 1) : ''))
    }

    /**
     * 移除指定单位和它的所有关联.
     */
    remove({unitId}: RemoveUnitReq) {
        if (!this.getData(unitId)) return fail(ErrorCode.DataNotFound, '单位不存在')
        this.removeData(unitId)
        return ok('已移除角色 #' + unitId)
    }

    /**
     * 移除指定单位和所有布阵关联. 装备及饰品仍归存档所有.
     */
    removeData(id: number) {
        const save = DataManager.inst().save
        for (const formation of Object.values(save.FormationMap)) {
            for (const team of formation.Teams) {
                for (const [slot, unitId] of Object.entries(team.UnitIdMap)) {
                    if (unitId === id) delete team.UnitIdMap[Number(slot)]
                }
            }
        }
        EquipmentManager.inst().unequipAll(id)
        delete save.UnitMap[id]
    }

    /**
     * 生成单位实例. 直接创建和合成不走抽卡的重复角色折算.
     */
    createData(templateId: number) {
        const save = DataManager.inst().save
        const id = nextInstanceId(save)
        save.UnitMap[id] = {
            Id: id,
            TemplateId: templateId,
            Level: 1,
            Quality: 0,
            Stage: 0,
            DuplicateCount: 0,
            Constellation: 0,
            EquipIdMap: {},
            AccessoryIds: []
        }
        return id
    }
}

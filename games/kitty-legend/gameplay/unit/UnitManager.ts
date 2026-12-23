import {UnitStage} from '../defines/Enums.ts'
import {getVanillaTables, TemplateManager} from '../template/TemplateManager.ts'
import {
    templateName,
    type TemplateType,
    StarterUnitTemplate,
    UnitTemplate,
    SkillTemplate
} from '../template/Templates.ts'
import type {GetTeamLoadoutReq} from '../contracts/FormationContracts.ts'
import {buildLoadout} from '../combat/scenario/CombatLoadout.ts'
import {SaveManager} from '../save/SaveManager.ts'
import {EquipmentManager} from '../equipment/EquipmentManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import {DataManager} from '../data/DataManager.ts'
import {fail, ok} from '../defines/Result.ts'
import type {GetUnitReq, RemoveUnitReq, CreateUnitReq} from '../contracts/UnitContracts.ts'
import {PromotionManager} from '../promotion/PromotionManager.ts'

/**
 * 玩家单位管理器.
 */
export class UnitManager extends ServiceBase {

    /**
     * 获取全部单位.
     */
    getAll() {
        return Object.values(DataManager.inst().save.UnitMap).map(row =>
            PromotionManager.inst().describeUnit(row, TemplateManager.inst().tables)
        )
    }

    /**
     * 获取指定单位.
     */
    get({unitId}: GetUnitReq) {
        const unit = this.getData(unitId)
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        return {success: true as const, data: PromotionManager.inst().describeUnit(unit, TemplateManager.inst().tables)}
    }

    /**
     * 按实例编号获取角色数据.
     */
    getData(unitId: number) {
        return Number.isSafeInteger(unitId) ? DataManager.inst().save.UnitMap[unitId] : undefined
    }

    /**
     * 玩家角色必须有初始星级的成长规则, 战斗专用召唤物不参与发放.
     */
    getPlayerTemplates() {
        const tables = TemplateManager.inst().tables
        const stars = new Set(tables.QualityRuleTemplate.map(row => row.Quality))
        return tables.UnitTemplate.filter(row => stars.has(row.Star))
    }

    /**
     * 创建并持有单位实例.
     */
    create(req: CreateUnitReq) {
        const save = DataManager.inst().save
        if (!this.getPlayerTemplates().some(row => row.Id === req.templateId))
            return fail(ErrorCode.TemplateNotFound, '该模板不可作为玩家角色')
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
        const id = DataManager.inst().nextInstanceId(save)
        save.UnitMap[id] = {
            Id: id,
            TemplateId: templateId,
            Level: 1,
            Quality: 0,
            Stage: UnitStage.Initial,
            DuplicateCount: 0,
            Constellation: 0,
            EquipIdMap: {},
            AccessoryIds: []
        }
        return id
    }

    /**
     * 将角色穿戴的实际词条转换为本场独占的负编号预设, 保留强化前的基础值.
     */
    getLoadout({unitId}: GetUnitReq) {
        return SaveManager.inst().query(save => {
            const unit = save.UnitMap[unitId]
            if (!unit) return undefined
            return buildLoadout(save, unit)
        })
    }

    /**
     * 按保存的槽位生成试战快照. 跳过空位时保留每个角色原来的出场坐标.
     */
    getTeamLoadout({type, teamIndex}: GetTeamLoadoutReq) {
        return SaveManager.inst().query(save => {
            const team = save.FormationMap[type]?.Teams.find(row => row.TeamIndex === teamIndex)
            const rule = TemplateManager.inst().tables.FormationTemplate.find(row => row.Type === type)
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

    private indexById<T extends TemplateType>(rows: readonly InstanceType<T>[], type: T) {
        const index = new Map<number, InstanceType<T>>()
        for (const row of rows) {
            if (!Number.isSafeInteger(row.Id) || index.has(row.Id))
                throw Error(`${templateName(type)} 的 Id 无效或重复: ${row.Id}`)
            index.set(row.Id, row)
        }
        return index
    }

    /**
     * 解析单位图鉴和开局候选, 校验引用后才向调用方发布.
     */
    createCatalog(
        unitRows = getVanillaTables().UnitTemplate,
        skillRows = getVanillaTables().SkillTemplate,
        starterRows = getVanillaTables().StarterUnitTemplate
    ) {
        const skillIndex = this.indexById(skillRows, SkillTemplate)
        const unitIndex = this.indexById(unitRows, UnitTemplate)
        this.indexById(starterRows, StarterUnitTemplate)
        const entries = Array.from(unitIndex.values(), unit => {
            const abilities = unit.Skills.map(id => {
                const skill = skillIndex.get(id)
                if (!skill) throw Error(`单位 ${unit.Id} 引用了不存在的技能 ${id}`)
                return Object.freeze({id, name: skill.Name, desc: skill.Desc})
            })
            return Object.freeze({
                id: unit.Id,
                name: unit.Name,
                star: unit.Star,
                role: unit.Role,
                hp: unit.Hp,
                attack: unit.Attack,
                magic: unit.Magic,
                skills: Object.freeze(abilities)
            })
        })
        const byId = new Map(entries.map(unit => [unit.id, unit]))
        const candidates = Array.from(new Set(starterRows.map(row => row.UnitId)), id => {
            const unit = byId.get(id)
            if (!unit) throw Error(`开局配置引用了不存在的单位 ${id}`)
            return unit
        })
        return Object.freeze({units: Object.freeze(entries), starters: Object.freeze(candidates)})
    }
}

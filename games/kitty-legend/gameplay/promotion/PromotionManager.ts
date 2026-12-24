import {UnitStage} from '../defines/Enums.ts'
import {type Tables, ItemTemplate, UnitTemplate} from '../template/Templates.ts'
import {UnitManager} from '../unit/UnitManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {TemplateManager} from '../template/TemplateManager.ts'
import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import type {
    ConvertDuplicateUnitResp,
    ComposeUnitReq,
    LevelUpUnitReq,
    AdvanceUnitStageReq,
    UpgradeUnitQualityReq,
    UpgradeConstellationReq,
    SetDuplicateReq,
    ConvertDuplicateUnitReq
} from '../contracts/PromotionContracts.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import type {UnitData} from '../data/Datas.ts'
import {fail, ok} from '../defines/Result.ts'

/**
 * 养成扣款所需的道具编号与数量.
 */
type Cost = [itemId: number, count: number]

/**
 * 单位养成管理器.
 */
export class PromotionManager extends ServiceBase {

    /**
     * 提升单位等级.
     */
    levelUp(req: LevelUpUnitReq) {
        const tables = TemplateManager.inst().tables
        const unit = UnitManager.inst().getData(req.unitId)
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        const quality = this.getQuality(unit)
        if (!Number.isInteger(req.targetLevel) || req.targetLevel <= unit.Level)
            return fail(ErrorCode.InvalidArgument, '目标等级必须高于当前等级')
        const rule = tables.QualityRuleTemplate.find(row => row.Quality === quality)
        if (!rule) return fail(ErrorCode.TemplateNotFound, '品质规则配置不存在')
        if (req.targetLevel > rule.MaxLevel) return fail(ErrorCode.InvalidState, '目标等级超过当前品质上限')
        const error = this.pay(this.levelCosts(tables, unit, req.targetLevel), '升级材料不足')
        if (error) return error
        unit.Level = req.targetLevel
        return ok('已升级至 Lv.' + unit.Level)
    }

    /**
     * 将指定单位提升到下一成长阶段.
     */
    advanceStage(req: AdvanceUnitStageReq) {
        const tables = TemplateManager.inst().tables
        const unit = UnitManager.inst().getData(req.unitId)
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        const error = this.pay(this.stageCosts(tables, unit), '成长阶段材料不足')
        if (error) return error
        unit.Stage++
        return ok(unit.Stage === UnitStage.Evolved ? '已进化' : '已觉醒')
    }

    /**
     * 消耗星辉提升目标单位星级.
     */
    upgradeQuality(req: UpgradeUnitQualityReq) {
        const tables = TemplateManager.inst().tables
        const unit = UnitManager.inst().getData(req.unitId)
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        const quality = this.getQuality(unit)
        if (quality >= 6) return fail(ErrorCode.InvalidState, '单位星级已经达到上限')
        const rule = tables.QualityRuleTemplate.find(row => row.Quality === quality + 1)
        if (!rule || rule.UpgradeCostCount <= 0) return fail(ErrorCode.TemplateNotFound, '升星消耗配置不存在')
        const error = this.pay([[rule.UpgradeCostItemId, rule.UpgradeCostCount]], '星辉不足')
        if (error) return error
        unit.Quality++
        return ok('已升至 ' + (quality + 1) + '★')
    }

    /**
     * 消耗一个重复角色数量提升命座.
     */
    upgradeConstellation(req: UpgradeConstellationReq) {
        const tables = TemplateManager.inst().tables
        const unit = UnitManager.inst().getData(req.unitId)
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        if (unit.Constellation >= 6) return fail(ErrorCode.InvalidState, '单位命座已经达到上限')
        if (!unit.DuplicateCount) return fail(ErrorCode.ResourceNotEnough, '没有可用的重复角色')
        if (
            !tables.ConstellationTemplate.some(
                row => row.Level === unit.Constellation + 1 && (!row.UnitId || row.UnitId === unit.TemplateId)
            )
        ) {
            return fail(ErrorCode.TemplateNotFound, '命座配置不存在')
        }
        unit.DuplicateCount--
        unit.Constellation++
        return ok('命座 ' + unit.Constellation)
    }

    /**
     * 设置重复角色数量.
     */
    setDuplicate(req: SetDuplicateReq) {
        const unit = UnitManager.inst().getData(req.unitId)
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        if (!Number.isInteger(req.count) || req.count < 0 || req.count > 0x7fffffff)
            return fail(ErrorCode.InvalidArgument, '重复角色数量无效')
        unit.DuplicateCount = req.count
        return ok('重复角色 × ' + req.count)
    }

    /**
     * 将指定数量的重复角色转换为星辉.
     */
    convertDuplicate(req: ConvertDuplicateUnitReq) {
        const tables = TemplateManager.inst().tables
        const unit = UnitManager.inst().getData(req.unitId)
        if (!unit) return fail(ErrorCode.DataNotFound, '单位不存在')
        const quality = this.getQuality(unit)
        if (!Number.isInteger(req.count) || req.count < 1) return fail(ErrorCode.InvalidArgument, '转换数量必须大于 0')
        if (unit.DuplicateCount < req.count) return fail(ErrorCode.ResourceNotEnough, '重复角色数量不足')
        // 转换按角色初始星级结算, 升星不改变兑换比例.
        const rule = tables.QualityRuleTemplate.find(row => row.Quality === quality - unit.Quality)
        if (!rule || rule.DuplicateStarshineCount <= 0)
            return fail(ErrorCode.TemplateNotFound, '重复角色转换配置不存在')
        const result = InventoryManager.inst().describeChange(rule.UpgradeCostItemId, () =>
            InventoryManager.inst().add({
                itemId: rule.UpgradeCostItemId,
                count: req.count * rule.DuplicateStarshineCount
            })
        )
        if (!result.success) return result
        unit.DuplicateCount -= req.count
        const conversion: ConvertDuplicateUnitResp = {
            Unit: structuredClone(unit),
            Starshine: InventoryManager.inst().get({itemId: rule.UpgradeCostItemId}),
            ConvertedCount: req.count
        }
        return {...result, conversion}
    }

    /**
     * 根据模板初始星级和品质增量计算当前星级.
     */
    getQuality(unit: UnitData) {
        return TemplateManager.inst().get(UnitTemplate, unit.TemplateId)!.Star + unit.Quality
    }

    /**
     * 消耗指定单位实例进行合成.
     */
    compose(req: ComposeUnitReq) {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        const units = UnitManager.inst()
        const recipe = tables.ComposeTemplate.find(row => row.Id === req.composeTemplateId)
        if (!recipe || !tables.UnitTemplate.some(row => row.Id === recipe.ResultUnitId))
            return fail(ErrorCode.TemplateNotFound, '合成配置不存在')
        const ids = req.materialUnitIds
        if (new Set(ids).size !== ids.length) return fail(ErrorCode.InvalidArgument, '合成材料重复')
        const remaining = [...recipe.CostUnitIds]
        for (const id of ids) {
            const unit = save.UnitMap[id]
            if (!Number.isSafeInteger(id) || !unit) return fail(ErrorCode.DataNotFound, '合成材料单位不存在')
            if (unit.Level < recipe.RequiredLevel) return fail(ErrorCode.InvalidArgument, '合成材料等级不足')
            if (this.getQuality(unit) < recipe.RequiredQuality)
                return fail(ErrorCode.InvalidArgument, '合成材料品质不足')
            const index = remaining.indexOf(unit.TemplateId)
            if (index < 0) return fail(ErrorCode.InvalidArgument, '合成材料不匹配')
            remaining.splice(index, 1)
        }
        if (remaining.length || !ids.length) return fail(ErrorCode.InvalidArgument, '合成材料不匹配')
        for (const id of ids) units.removeData(id)
        return ok('已合成角色 #' + units.createData(recipe.ResultUnitId))
    }

    /**
     * 汇总逐级消耗. 缺少任一级配置时不允许部分扣款.
     */
    levelCosts(tables: Tables, unit: Pick<UnitData, 'Level'>, target: number) {
        const totals = new Map<number, number>()
        for (let level = unit.Level + 1; level <= target; level++) {
            const rows = tables.PromotionTemplate.filter(row => row.Level === level)
            if (rows.length !== 1) return
            const rule = rows[0]!
            totals.set(rule.CostItemId, (totals.get(rule.CostItemId) ?? 0) + rule.CostCount)
        }
        return [...totals]
    }

    /**
     * 按余额和星级上限求能一次升到的最高等级, 不足时返回当前等级.
     */
    affordableLevel(tables: Tables, level: number, maxLevel: number, countOf: (id: number) => number) {
        const spent = new Map<number, number>()
        while (level < maxLevel) {
            const rows = tables.PromotionTemplate.filter(row => row.Level === level + 1)
            if (rows.length !== 1) break
            const {CostItemId, CostCount} = rows[0]!
            const total = (spent.get(CostItemId) ?? 0) + CostCount
            if (total > countOf(CostItemId)) break
            spent.set(CostItemId, total)
            level++
        }
        return level
    }

    /**
     * 根据角色与当前阶段查询下一阶段的消耗.
     */
    private stageCosts(tables: Tables, unit: UnitData): Cost[] | undefined {
        const stage = tables.UnitStageTemplate.find(
            row => row.UnitId === unit.TemplateId && row.FromStage === unit.Stage
        )
        if (!stage || stage.ToStage !== unit.Stage + 1 || stage.CostItemIds.length !== stage.CostCounts.length) return
        return stage.CostItemIds.map((id, i) => [id, stage.CostCounts[i]!])
    }

    /**
     * 返回角色养成信息及对应消耗. 等级消耗为从当前等级升至目标的总数.
     */
    describeUnit(unit: UnitData, tables: Tables) {
        const template = tables.UnitTemplate.find(row => row.Id === unit.TemplateId)!
        const star = template.Star + unit.Quality
        const rule = (quality: number) => tables.QualityRuleTemplate.find(row => row.Quality === quality)
        const maxLevel = rule(star)?.MaxLevel ?? unit.Level
        const next = rule(star + 1)
        const describe = (costs: Cost[] | undefined) =>
            costs
                ?.map(([id, count]) => tables.ItemTemplate.find(row => row.Id === id)!.Name + ' × ' + count)
                .join(' · ')
        return {
            id: unit.Id,
            templateId: template.Id,
            name: template.Name,
            level: unit.Level,
            star,
            maxLevel,
            stage: unit.Stage,
            constellation: unit.Constellation,
            duplicates: unit.DuplicateCount,
            starshine: rule(template.Star)?.DuplicateStarshineCount ?? 0,
            stageCost: describe(this.stageCosts(tables, unit)),
            qualityCost: next && describe([[next.UpgradeCostItemId, next.UpgradeCostCount]])
        }
    }

    private pay(costs: Cost[] | undefined, message: string) {
        if (!costs) return fail(ErrorCode.TemplateNotFound, '养成消耗配置不完整')
        const inventory = InventoryManager.inst()
        const totals = new Map<number, number>()
        // 同一道具可能出现多次, 全部材料足够后再统一扣除.
        for (const [id, count] of costs) {
            const total = (totals.get(id) ?? 0) + count
            if (
                !Number.isInteger(count) ||
                count < 0 ||
                total > 0x7fffffff ||
                !TemplateManager.inst().has(ItemTemplate, id)
            )
                return fail(ErrorCode.TemplateNotFound, '养成消耗道具配置无效')
            totals.set(id, total)
        }
        for (const [id, count] of totals)
            if (!inventory.hasEnough(id, count)) return fail(ErrorCode.ResourceNotEnough, message)
        for (const [itemId, count] of totals) inventory.consume({itemId, count})
    }
}

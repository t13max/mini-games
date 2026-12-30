import {UnitManager} from '../unit/UnitManager.ts'
import {InventoryManager} from '../inventory/InventoryManager.ts'
import {TemplateManager} from '../template/TemplateManager.ts'
import {parseTicketRule} from '../template/TableValidator.ts'
import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import type {DrawResp, DrawReq, GetDrawProgressReq, DrawPoolProgressResp} from '../contracts/DrawContracts.ts'
import {ItemUseType, DrawType} from '../defines/Enums.ts'
import type {DrawPoolData, UnitData} from '../data/Datas.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import {fail} from '../defines/Result.ts'

/**
 * 抽卡管理器.
 */
export class DrawManager extends ServiceBase {

    /**
     * 获取指定卡池的抽卡和保底进度.
     */
    getProgress(req: GetDrawProgressReq) {
        const poolId = req.poolId || DataManager.inst().save.DrawPoolId
        return DrawManager.toProgressResp(poolId, DataManager.inst().save.Draw.PoolMap[poolId])
    }

    /**
     * 构造卡池进度, 未抽取时各项计数为零.
     */
    static toProgressResp(poolId: number, progress?: DrawPoolData): DrawPoolProgressResp {
        return {
            id: poolId,
            total: progress?.TotalCount ?? 0,
            four: progress?.FourStarPityCount ?? 0,
            five: progress?.FiveStarPityCount ?? 0
        }
    }

    /**
     * 按配置顺序抽取, 每次抽取都更新未拥有保护和双保底进度.
     */
    draw(req: DrawReq) {
        const save = DataManager.inst().save
        const tables = TemplateManager.inst().tables
        if (req.count !== DrawType.One && req.count !== DrawType.Ten)
            return fail(ErrorCode.InvalidArgument, '抽取次数类型无效')
        const id = req.poolId === undefined || req.poolId === 0 ? save.DrawPoolId : req.poolId
        const pool = tables.DrawPoolTemplate.find(row => row.Id === id)
        const entries = tables.DrawEntryTemplate.filter(row => row.PoolId === id && row.Weight > 0)
        if (!pool || !entries.length) return fail(ErrorCode.InvalidState, '卡池为空')
        if (
            pool.UniqueDrawCount < 0 ||
            pool.FourStarGuarantee <= 0 ||
            pool.FiveStarGuarantee < pool.FourStarGuarantee
        ) {
            return fail(ErrorCode.TemplateNotFound, '卡池保护或保底规则无效')
        }
        const templates = new Map(tables.UnitTemplate.map(row => [row.Id, row]))
        if (entries.some(row => !templates.has(row.UnitId)))
            return fail(ErrorCode.TemplateNotFound, '卡池单位模板不存在')
        let costId = pool.CostItemId
        let cost = pool.CostCount * req.count
        let minimum = 0
        if (req.ticketItemId) {
            const ticket = tables.ItemTemplate.find(item => item.Id === req.ticketItemId)
            if (ticket?.UseType !== ItemUseType.DrawTicket)
                return fail(ErrorCode.TemplateNotFound, '特殊抽卡券配置不存在')
            const rule = parseTicketRule(ticket)
            if (rule.poolId && rule.poolId !== id) return fail(ErrorCode.InvalidArgument, '该召唤券不适用于当前卡池')
            minimum = rule.minimum
            costId = req.ticketItemId
            cost = req.count
        } else if (!InventoryManager.inst().hasEnough(costId, cost)) {
            if (req.allowDiamond !== true || pool.AlternativeCostItemId <= 0 || pool.AlternativeCostCount <= 0) {
                return fail(ErrorCode.ResourceNotEnough, '召唤券不足, 未使用钻石')
            }
            // 原版按整次抽取替换消耗, 不混用剩余召唤券.
            costId = pool.AlternativeCostItemId
            cost = pool.AlternativeCostCount * req.count
        }
        const currency = tables.ItemTemplate.find(item => item.Id === costId)
        if (!currency || !Number.isSafeInteger(cost) || cost < 0)
            return fail(ErrorCode.TemplateNotFound, '抽卡消耗配置无效')
        if (!InventoryManager.inst().consume({itemId: costId, count: cost}).success)
            return fail(ErrorCode.ResourceNotEnough, currency.Name + '不足')
        const progress = save.Draw.PoolMap[id] ?? {TotalCount: 0, FourStarPityCount: 0, FiveStarPityCount: 0}
        const random = RandomUtils.forSave(save)
        const owned = new Map<number, UnitData>()
        for (const unit of Object.values(save.UnitMap))
            if (!owned.has(unit.TemplateId)) owned.set(unit.TemplateId, unit)
        const results: string[] = []
        const response: DrawResp = {
            PoolId: id,
            TotalCount: progress.TotalCount + req.count,
            CostItemId: costId,
            CostCount: cost,
            Reward: {Items: [], Units: [], Equips: [], Accessories: []},
            Duplicates: []
        }
        for (let i = 0; i < req.count; i++) {
            progress.FourStarPityCount++
            progress.FiveStarPityCount++
            const guarantee =
                progress.FiveStarPityCount >= pool.FiveStarGuarantee
                    ? 5
                    : progress.FourStarPityCount >= pool.FourStarGuarantee
                      ? 4
                      : 0
            const quality = Math.max(minimum, guarantee)
            const eligible = entries.filter(row => row.Quality >= quality)
            // 未拥有保护只在有符合保底星级的新英雄时生效.
            const unowned =
                progress.TotalCount < pool.UniqueDrawCount ? eligible.filter(row => !owned.has(row.UnitId)) : []
            const candidates = unowned.length ? unowned : eligible
            if (!candidates.length) return fail(ErrorCode.InvalidState, '卡池缺少符合保底条件的角色')
            let weight = random.next(candidates.reduce((sum, row) => sum + row.Weight, 0))
            const selected = candidates.find(row => (weight -= row.Weight) < 0)!
            if (selected.Quality >= 4) progress.FourStarPityCount = 0
            if (selected.Quality >= 5) progress.FiveStarPityCount = 0
            progress.TotalCount++
            const unit = owned.get(selected.UnitId)
            const name = templates.get(selected.UnitId)!.Name.split('·')[0]
            if (unit) {
                unit.DuplicateCount++
                const {Id: UnitId, TemplateId, DuplicateCount} = unit
                response.Duplicates.push({UnitId, TemplateId, DuplicateCount})
                results.push(name + ' 重复 +1')
            } else {
                const instance = UnitManager.inst().createData(selected.UnitId)
                owned.set(selected.UnitId, save.UnitMap[instance]!)
                response.Reward.Units.push(structuredClone(save.UnitMap[instance]!))
                results.push(name + ' #' + instance)
            }
        }
        save.Draw.PoolMap[id] = progress
        save.DrawPoolId = id
        return {success: true as const, draw: response, data: currency.Name + ' −' + cost + '　' + results.join('、')}
    }
}

import type {GameTables} from '../../template/GameTables.ts'
import type {UnitData} from '../../data/Datas.ts'

/**
 * 养成扣款所需的道具编号与数量.
 */
export type Cost = [itemId: number, count: number]

/**
 * 汇总逐级消耗. 缺少任一级配置时不允许部分扣款.
 */
export function levelCosts(tables: GameTables, unit: Pick<UnitData, 'Level'>, target: number) {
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
 * 根据角色与当前阶段查询下一阶段的消耗.
 */
export function stageCosts(tables: GameTables, unit: UnitData): Cost[] | undefined {
    const stage = tables.UnitStageTemplate.find(row => row.UnitId === unit.TemplateId && row.FromStage === unit.Stage)
    if (!stage || stage.ToStage !== unit.Stage + 1 || stage.CostItemIds.length !== stage.CostCounts.length) return
    return stage.CostItemIds.map((id, i) => [id, stage.CostCounts[i]!])
}

/**
 * 返回角色养成信息及对应消耗. 等级消耗为从当前等级升至目标的总数.
 */
export function describeUnit(unit: UnitData, tables: GameTables) {
    const template = tables.UnitTemplate.find(row => row.Id === unit.TemplateId)!
    const star = template.Star + unit.Quality
    const rule = (quality: number) => tables.QualityRuleTemplate.find(row => row.Quality === quality)
    const maxLevel = rule(star)?.MaxLevel ?? unit.Level
    const next = rule(star + 1)
    const describe = (costs: Cost[] | undefined) =>
        costs?.map(([id, count]) => tables.ItemTemplate.find(row => row.Id === id)!.Name + ' × ' + count).join(' · ')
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
        stageCost: describe(stageCosts(tables, unit)),
        qualityCost: next && describe([[next.UpgradeCostItemId, next.UpgradeCostCount]])
    }
}

/**
 * 查询一次升级的总材料消耗.
 */
export function getLevelCosts(tables: GameTables, current: number, target: number) {
    return levelCosts(tables, {Level: current}, target)
        ?.map(([id, count]) => tables.ItemTemplate.find(row => row.Id === id)!.Name + ' × ' + count)
        .join(' · ')
}

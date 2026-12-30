import {BATTLE_SCENES} from '../defines/BattleScenes.ts'
import {ItemUseType, UnitStage} from '../defines/Enums.ts'
import {CombatModeType} from '../combat/rule/CombatRuleTypes.ts'
import type {BuffEffectTemplate, ItemTemplate, Tables} from './Templates.ts'
import {BuffEffectType} from '../combat/unit/buff/effect/BuffEffectType.ts'

/**
 * 解析特殊券限定的卡池和最低星级, 卡池 0 表示通用.
 */
export function parseTicketRule(ticket: ItemTemplate) {
    const parts = /^(\d+)\*([0-5])$/.exec(ticket.UseParams)
    if (!parts) throw Error('召唤券参数无效 ' + ticket.Id)
    return {poolId: Number(parts[1]), minimum: Number(parts[2])}
}

/**
 * 对照原表工具校验怪物等级, 副本, 奖励, 卡池, 开局和商店规则.
 */
export function validateCrossTableRules(t: Tables) {
    const units = new Map(t.UnitTemplate.map(row => [row.Id, row]))
    const skills = new Set(t.SkillTemplate.map(row => row.Id))
    for (const skill of t.SkillTemplate) {
        if (skill.StartBuffId && !t.BuffTemplate.some(buff => buff.Id === skill.StartBuffId))
            throw Error('技能入场增益不存在 ' + skill.Id)
    }
    const levels = new Map(t.QualityRuleTemplate.map(row => [row.Quality, row.MaxLevel]))
    if (levels.size !== t.QualityRuleTemplate.length) throw Error('QualityRuleTemplate 星级重复')
    for (const unit of units.values()) {
        if (unit.Skills.some(id => !skills.has(id))) throw Error('UnitTemplate 技能不存在 ' + unit.Id)
    }
    for (const row of t.BuffEffectTemplate) {
        validateEffect(row)
    }
    for (const row of t.MonsterTemplate) {
        const unit = units.get(row.UnitId)
        if (!unit) throw Error('MonsterTemplate 单位不存在 ' + row.Id)
        const star = unit.Star + row.Quality
        const limit = levels.get(star)
        if (row.Quality < 0 || star > 6 || !limit || row.Level < 1 || row.Level > limit) {
            throw Error('MonsterTemplate 星级或等级无效 ' + row.Id)
        }
    }
    for (const row of t.DungeonTemplate) {
        if (!BATTLE_SCENES.has(row.SceneId)) throw Error('DungeonTemplate SceneId 无效 ' + row.Id + '/' + row.SceneId)
        if (
            row.BattleCount !== row.EnemyLevelRates.length ||
            row.EnemyLevelRates.some(rate => rate < 1 || rate > 100) ||
            row.RequiredTowerLevel < 0
        ) {
            throw Error('DungeonTemplate 敌方等级比例或主线层数无效 ' + row.Id)
        }
    }
    const rewards = new Set(t.RewardTemplate.map(row => row.Id))
    for (const row of t.RewardTemplate) {
        if (row.Random.length !== row.Weights.length || row.Weights.some(w => w <= 0))
            throw Error('RewardTemplate 权重无效 ' + row.Id)
    }
    for (const row of t.DrawEntryTemplate) {
        if (
            !t.DrawPoolTemplate.some(pool => pool.Id === row.PoolId) ||
            row.Weight <= 0 ||
            units.get(row.UnitId)?.Star !== row.Quality
        ) {
            throw Error('DrawEntryTemplate 卡池, 权重或星级无效 ' + row.Id)
        }
    }
    for (const pool of t.DrawPoolTemplate) {
        const entries = t.DrawEntryTemplate.filter(row => row.PoolId === pool.Id)
        const unique = new Set(entries.map(row => row.UnitId))
        if (
            entries.reduce((sum, row) => sum + row.Weight, 0) !== 10000 ||
            pool.UniqueDrawCount < 0 ||
            pool.UniqueDrawCount > unique.size
        ) {
            throw Error('DrawPoolTemplate 权重总和或去重抽数无效 ' + pool.Id)
        }
    }
    for (const ticket of t.ItemTemplate) {
        if (ticket.UseType !== ItemUseType.DrawTicket) continue
        const rule = parseTicketRule(ticket)
        if (rule.poolId && !t.DrawPoolTemplate.some(pool => pool.Id === rule.poolId))
            throw Error('召唤券卡池不存在 ' + ticket.Id)
    }
    for (const row of t.StarterUnitTemplate) {
        if (!units.has(row.UnitId) || !rewards.has(row.RewardId))
            throw Error('StarterUnitTemplate 单位或奖励不存在 ' + row.Id)
    }
    const [training] = t.TrainingTemplate
    if (t.TrainingTemplate.length !== 1 || !training) throw Error('TrainingTemplate 必须配置一行练习规则')
    const opponent = units.get(training.TemplateId)
    if (
        !opponent ||
        training.Quality < 0 ||
        training.Level < 1 ||
        training.Level > (levels.get(opponent.Star + training.Quality) ?? 0) ||
        training.Stage < UnitStage.Initial ||
        training.Stage > UnitStage.Awakened ||
        training.Constellation < 0 ||
        training.Constellation > 6
    )
        throw Error('TrainingTemplate 对手模板, 等级或养成参数无效')
    if (
        !CombatModeType[training.ModeType] ||
        training.ModeType === CombatModeType.Survival ||
        !t.FormationTemplate.some(row => row.Type === training.FormationType) ||
        training.FactionId <= 1 ||
        training.MaxDuration <= 0 ||
        training.MaxDuration > 1800
    )
        throw Error('TrainingTemplate 玩法, 阵型, 阵营或战斗时长无效')
    const [shop] = t.ShopRuleTemplate
    if (
        !shop ||
        t.ShopRuleTemplate.length !== 1 ||
        !t.ItemTemplate.some(row => row.Id === shop.RefreshCostItemId) ||
        shop.DailyRefreshLimit <= 0 ||
        shop.DailyRefreshLimit !== shop.RefreshCosts.length ||
        shop.RefreshCosts.some(n => n <= 0)
    ) {
        throw Error('ShopRuleTemplate 行数, 刷新道具或消耗无效')
    }
}

/**
 * 检查表字段和注册表编号是否符合原版数值范围.
 */
export function isTableValue(value: unknown, type: string): boolean {
    if (type.endsWith('[]')) return Array.isArray(value) && value.every(item => isTableValue(item, type.slice(0, -2)))
    if (type === 'string') return typeof value === 'string'
    if (typeof value !== 'number') return false
    return type === 'int' ? (value | 0) === value : Number.isFinite(Math.fround(value))
}

/**
 * 持续伤害只接受三种已定义的伤害类型.
 */
export function validateEffect(row: BuffEffectTemplate) {
    if (row.Effect === BuffEffectType.Dot && (row.Param7 < 1 || row.Param7 > 3))
        throw Error('持续伤害效果的 Param7 必须为 1-3: ' + row.Id)
}

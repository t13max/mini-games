import type {DungeonTemplate} from '../../template/DungeonTemplate.ts'
import type {DungeonChallengeResp} from '../../contracts/DungeonContracts.ts'
import {ErrorCode} from '../../defines/ErrorCode.ts'
import {fail} from '../../service/Result.ts'
import type {DungeonBattleData, SaveData} from '../../data/Datas.ts'
import {RandomUtils} from '../../random/RandomUtils.ts'
import type {dungeonTables} from '../../template/BattleTables.ts'

/**
 * 挑战生成和校验所需的副本配置.
 */
export type DungeonTables = typeof dungeonTables

function combineSeed(saveSeed: number, dungeonId: number) {
    const value = saveSeed ^ Math.imul(dungeonId, 0x9e3779b9)
    return value ^ (value >>> 16)
}

function buildChallengeData(seed: number, dungeon: DungeonTemplate, tables: DungeonTables) {
    const {BattleCount, EnemyLevelRates, EnemyGroupIds, EnemyGroupWeights, FormationLimit} = dungeon
    if (BattleCount < 1 || BattleCount > 3) return fail(ErrorCode.InvalidState, '副本连续战斗数量必须在 1 到 3 之间')
    if (EnemyLevelRates.length !== BattleCount || EnemyLevelRates.some(rate => rate < 1 || rate > 100)) {
        return fail(ErrorCode.InvalidState, '副本各场敌人等级比例配置无效')
    }
    if (
        !EnemyGroupIds.length ||
        EnemyGroupIds.length !== EnemyGroupWeights.length ||
        new Set(EnemyGroupIds).size !== EnemyGroupIds.length
    ) {
        return fail(ErrorCode.InvalidState, '副本敌方编组配置不完整')
    }
    const candidates = []
    for (const [index, id] of EnemyGroupIds.entries()) {
        const weight = EnemyGroupWeights[index]!
        if (weight <= 0) return fail(ErrorCode.InvalidState, '敌方编组权重必须大于 0')
        const group = tables.EnemyGroupTemplate.find(row => row.Id === id)
        if (!group) return fail(ErrorCode.TemplateNotFound, '敌方编组不存在')
        if (!group.Theme.trim() || !group.MonsterIds.length || group.MonsterIds.length > FormationLimit) {
            return fail(ErrorCode.InvalidState, '敌方编组 ' + id + ' 配置无效')
        }
        const units = group.MonsterIds.map(monster => tables.MonsterTemplate.find(row => row.Id === monster)?.UnitId)
        if (units.includes(undefined)) return fail(ErrorCode.TemplateNotFound, '敌方编组 ' + id + ' 引用了不存在的怪物')
        if (!group.AllowDuplicateUnit && new Set(units).size !== units.length)
            return fail(ErrorCode.InvalidState, '敌方编组 ' + id + ' 包含重复单位')
        candidates.push({group, weight})
    }
    if (new Set(candidates.map(row => row.group.Theme)).size < BattleCount)
        return fail(ErrorCode.InvalidState, '副本候选敌阵的机制主题不足')
    const random = new RandomUtils(combineSeed(seed, dungeon.Id))
    const selectedThemes = new Set<string>()
    const data: DungeonBattleData = {DungeonId: dungeon.Id, Encounters: []}
    for (const [index, rate] of EnemyLevelRates.entries()) {
        const available = candidates.filter(row => !selectedThemes.has(row.group.Theme))
        let value = random.next(available.reduce((sum, row) => sum + row.weight, 0))
        const {group} = available.find(row => (value -= row.weight) < 0)!
        selectedThemes.add(group.Theme)
        data.Encounters.push({
            BattleIndex: index + 1,
            EnemyGroupId: group.Id,
            Theme: group.Theme,
            EnemyLevelRate: rate,
            MonsterIds: [...group.MonsterIds]
        })
    }
    return {success: true as const, data}
}

function validateStoredChallenge(dungeon: DungeonTemplate, data: DungeonBattleData, tables: DungeonTables) {
    if (
        data.DungeonId !== dungeon.Id ||
        !Array.isArray(data.Encounters) ||
        data.Encounters.length !== dungeon.BattleCount
    ) {
        return fail(ErrorCode.InvalidState, '存档内的副本敌阵与当前配置不一致')
    }
    const themes = new Set<string>()
    const indices = new Set<number>()
    for (const row of data.Encounters) {
        if (!row?.Theme || indices.has(row.BattleIndex) || themes.has(row.Theme))
            return fail(ErrorCode.InvalidState, '存档内的副本敌阵顺序或主题无效')
        indices.add(row.BattleIndex)
        themes.add(row.Theme)
        if (
            !Number.isInteger(row.BattleIndex) ||
            row.BattleIndex < 1 ||
            row.BattleIndex > dungeon.BattleCount ||
            row.EnemyLevelRate !== dungeon.EnemyLevelRates[row.BattleIndex - 1]
        )
            return fail(ErrorCode.InvalidState, '存档内的敌人等级比例已经失效')
        if (
            !Array.isArray(row.MonsterIds) ||
            !row.MonsterIds.length ||
            row.MonsterIds.length > dungeon.FormationLimit ||
            row.MonsterIds.some(id => !tables.MonsterTemplate.some(monster => monster.Id === id))
        )
            return fail(ErrorCode.InvalidState, '存档内的怪物编组已经失效')
    }
    return {success: true as const, data}
}

/**
 * 查询并固定当前存档的副本敌阵. 已有记录失效时保留现场, 不重新抽取.
 */
export function getChallengeData(save: SaveData, dungeonId: number, tables: DungeonTables) {
    const dungeon = tables.DungeonTemplate.find(row => row.Id === dungeonId)
    if (!dungeon) return fail(ErrorCode.TemplateNotFound, '副本不存在')
    const existing = save.DungeonBattleMap[dungeonId]
    if (existing) return validateStoredChallenge(dungeon, existing, tables)
    const result = buildChallengeData(save.Seed, dungeon, tables)
    if (result.success) save.DungeonBattleMap[dungeonId] = result.data
    return result
}

/**
 * 各场独立缩放怪物等级. 原版使用整数除法四舍五入, 最低一级.
 */
export function getMonsterLevel(level: number, rate: number) {
    return Math.max(1, Math.floor((level * rate + 50) / 100))
}

/**
 * 将已固定的敌阵转换为挑战预览.
 */
export function getChallengePreview({DungeonId, Encounters}: DungeonBattleData): DungeonChallengeResp {
    return {DungeonId, BattleCount: Encounters.length, Encounters: structuredClone(Encounters)}
}

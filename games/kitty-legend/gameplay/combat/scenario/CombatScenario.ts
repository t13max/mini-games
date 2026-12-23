import {getVanillaTables} from '../../template/TemplateManager.ts'
import * as UnitFactory from '../unit/UnitFactory.ts'
import {isObject, isInt32} from '../utils/ValidationUtils.ts'
import type {CombatExtensions} from '../../registry/RegistryAttributes.ts'
import {Constants} from '../Constants.ts'
import {CombatFactionIds, CombatModeType} from '../rule/CombatRuleTypes.ts'
import type {UnitManager} from '../../unit/UnitManager.ts'
import type {Tables} from '../../template/Templates.ts'

/**
 * 独立战斗所需的配置快照, 可由 Mod 提供.
 */
export type CombatTables = Tables & CombatExtensions
const f = Math.fround

/**
 * 校验独立战斗请求. 未移植的机制明确拒绝, 不按普通攻击静默替代.
 */
export function prepareScenario(request: unknown, tables: CombatTables = getVanillaTables()) {
    if (
        !isObject(request) ||
        !isInt32(request.ModeType) ||
        !CombatModeType[request.ModeType] ||
        !isInt32(request.Seed) ||
        !isInt32(request.DungeonId) ||
        typeof request.MaxDuration !== 'number' ||
        !(request.MaxDuration >= 0 && request.MaxDuration <= 1800) ||
        !Array.isArray(request.Units) ||
        !request.Units.length
    ) {
        throw Error('战斗参数无效, 时长范围 [0, 1800] 秒')
    }
    const modeType = request.ModeType
    const survivalStageId = request.SurvivalStageId ?? 0
    const survival = modeType === CombatModeType.Survival
    if (!isInt32(survivalStageId) || (survival ? survivalStageId <= 0 : survivalStageId !== 0))
        throw Error('生存玩法关卡编号无效')
    const stage = survival ? tables.SurvivalStageTemplate.find(row => row.Id === survivalStageId) : undefined
    if (survival && !stage) throw Error('生存玩法关卡配置不存在')
    const maxDuration = f(request.MaxDuration || stage?.Duration || Constants.DEFAULT_MAX_DURATION)
    const formation = tables.FormationTemplate.find(row => row.Type === request.FormationType)
    const counts = new Map<number, number>()
    const slots = [0, 0]
    const units = request.Units.map((row, index) => {
        if (!isObject(row) || !isInt32(row.FactionId) || row.FactionId < 0) throw Error('阵营编号无效')
        const count = (counts.get(row.FactionId) ?? 0) + 1
        counts.set(row.FactionId, count)
        let spawn: string | undefined
        if (!row.Position) {
            if (!formation) throw Error('阵容类型不存在')
            const side = row.FactionId === CombatFactionIds.Player ? 0 : 1
            const positions = side === 0 ? formation.AttackerPositions : formation.DefenderPositions
            const slot = slots[side]!
            if (slot >= formation.MaxUnits || !positions[slot]) throw Error('单位数超出阵型上限')
            slots[side] = slot + 1
            spawn = positions[slot]
        }
        return UnitFactory.createUnit(row, index, count, spawn, tables)
    })
    if (survival && !counts.has(CombatFactionIds.Player)) throw Error('生存玩法必须提供关卡和玩家单位')
    if (!survival && counts.size < 2) throw Error('双方都需要至少一个单位')
    return {units, tables, seed: request.Seed, dungeonId: request.DungeonId, modeType, survivalStageId, maxDuration}
}

/**
 * 单次战斗独有的运行状态, 与配置和存档分离.
 */
export type Fighter = ReturnType<typeof UnitFactory.createUnit>

/**
 * 网页试战和 CLI 共用配装摘要. 同一套装按件数合并, 散件保留名称.
 */
export function describeEquipment(
    request: {
        Units: {
            TemplateId: number
            FactionId: number
            Constellation: number
            EquipPresetIds: number[]
            AccessoryTemplateIds: number[]
        }[]
    },
    tables: CombatTables = getVanillaTables()
) {
    return request.Units.map(unit => {
        const name = tables.UnitTemplate.find(row => row.Id === unit.TemplateId)!.Name.split('·')[0]
        const equipment = []
        const items = new Map<string, number>()
        for (const id of unit.EquipPresetIds) {
            const preset = tables.EquipPresetTemplate.find(row => row.Id === id)!
            const equip = tables.EquipTemplate.find(row => row.Id === preset.EquipId)!
            equipment.push({id: equip.Id, level: preset.Level})
            const label = equip.SuitId ? tables.SuitTemplate.find(row => row.Id === equip.SuitId)!.Name : equip.Name
            items.set(label, (items.get(label) ?? 0) + 1)
        }
        const labels = [...items].map(([key, count]) => (count > 1 ? key + '×' + count : key))
        for (const id of unit.AccessoryTemplateIds)
            labels.push(tables.AccessoryTemplate.find(row => row.Id === id)!.Name)
        return {
            hasLoadout: !!unit.Constellation || labels.length > 0,
            unitId: unit.TemplateId,
            equipment,
            accessories: [...unit.AccessoryTemplateIds],
            label:
                (unit.FactionId === CombatFactionIds.Player ? '我方 ' : '敌方 ') +
                name +
                ' · 星座 ' +
                unit.Constellation +
                '  ' +
                labels.join(' / ')
        }
    })
}

type TrainingLoadout = NonNullable<ReturnType<UnitManager['getLoadout'] | UnitManager['getTeamLoadout']>>

/**
 * 使用存档配装挑战同人数的练习对手. 不覆盖全局预设, 不推进存档随机源.
 */
export function prepareTraining(loadout: TrainingLoadout, tables: CombatTables = getVanillaTables()) {
    const {
        Id,
        Key,
        DungeonId,
        Seed,
        FormationType: defaultFormation,
        MaxDuration,
        ModeType,
        ...opponent
    } = tables.TrainingTemplate[0]!
    const members = 'members' in loadout ? loadout.members : [loadout]
    const FormationType = 'members' in loadout ? loadout.type : defaultFormation
    const Units = [...members.map(member => member.hero), ...members.map(() => ({...opponent}))]
    return {
        request: {DungeonId, Seed, MaxDuration, ModeType, FormationType, Units},
        tables: {
            ...tables,
            EquipPresetTemplate: [...members.flatMap(member => member.presets), ...tables.EquipPresetTemplate]
        }
    }
}

import {getVanillaTables} from '../template/TemplateManager.ts'
import {DataManager} from '../data/DataManager.ts'
import {ServiceBase} from '../../framework/service/ServiceBase.ts'
import {ErrorCode} from '../defines/ErrorCode.ts'
import type {Result} from '../defines/Result.ts'
import type {UnitData, DungeonEncounterData} from '../data/Datas.ts'
import type {DungeonTables} from '../dungeon/DungeonManager.ts'
import {RandomUtils} from '../../framework/random/RandomUtils.ts'
import {type CombatTables} from './scenario/CombatScenario.ts'
import {CombatManager} from './CombatManager.ts'
import type {BattleInfo, BattleSeriesResp, CombatSeriesResp} from '../contracts/DungeonContracts.ts'

/**
 * 连续战斗管理器. 未指定种子时仅为整组战斗抽取一次, 任一场失败即停止.
 */
export class CombatSeriesManager extends ServiceBase {
    /**
     * 按场次分配独立种子和出战队伍, 失败时停止.
     */
    runData(
        dungeonId: number,
        encounters: DungeonEncounterData[],
        teams: UnitData[][],
        seed: number,
        tables: DungeonTables,
        combat: CombatTables = getVanillaTables()
    ): Result<BattleSeriesResp> {
        if (!encounters.length || teams.length !== encounters.length) {
            return {success: false, errorCode: ErrorCode.InvalidArgument, message: '连续战斗的敌阵与队伍数量不一致'}
        }
        const save = DataManager.inst().save
        const dungeon = tables.DungeonTemplate.find(row => row.Id === dungeonId)
        if (!dungeon) return {success: false, errorCode: ErrorCode.TemplateNotFound, message: '副本配置不存在'}
        if (!seed) {
            const random = RandomUtils.forSave(save)
            seed = random.next(1, 0x7fffffff)
        }
        const manager = CombatManager.inst()
        const battles: BattleInfo[] = []
        let duration = 0
        for (const [index, encounter] of encounters.entries()) {
            const battle = manager.runUnitsToEnd(
                {
                    DungeonId: dungeon.Id,
                    AttackerUnitIds: teams[index]!.map(unit => unit.Id),
                    MonsterIds: encounter.MonsterIds,
                    EnemyLevelRate: encounter.EnemyLevelRate,
                    Seed: CombatSeriesManager.createChildSeed(seed, index + 1)
                },
                tables,
                combat
            )
            battles.push(battle)
            const {result} = battle
            duration = Math.fround(duration + result.Duration)
            if (!result.PlayerWon) return {success: true, data: {battles, duration, won: false}}
        }
        return {success: true, data: {battles, duration, won: true}}
    }

    private static createChildSeed(seriesSeed: number, battleIndex: number) {
        let value = seriesSeed ^ Math.imul(battleIndex, 0x9e3779b9)
        value = Math.imul(value ^ (value >>> 16), 0x7feb352d)
        value = Math.imul(value ^ (value >>> 15), 0x846ca68b)
        return (((value ^ (value >>> 16)) >>> 0) % 0x7ffffffe) + 1
    }

    /**
     * 提取连续战斗的协议战报.
     */
    toResp(series: BattleSeriesResp): CombatSeriesResp {
        return {
            CompletedCount: series.battles.filter(row => row.result.PlayerWon).length,
            PlayerWon: series.won,
            TotalDuration: series.duration,
            Combats: series.battles.map(row => row.result)
        }
    }
}

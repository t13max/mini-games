import {getGameOverview} from '../core/gameplay/player/GameOverviewQuery.ts'
import {SaveManager} from '../core/gameplay/save/SaveManager.ts'
import {getChallenge, getProgress, adventure} from '../core/gameplay/dungeon/AdventureSettlement.ts'
import {getChallengePreview} from '../core/gameplay/dungeon/DungeonChallenge.ts'
import type {FailureCode} from '../core/defines/ErrorCode.ts'
import {compactReport} from './CombatCommand.ts'
import type {CombatTables} from '../core/combat/CombatScenario.ts'
import type {AdventureReq} from '../core/contracts/DungeonContracts.ts'
import type {DungeonTables} from '../core/gameplay/dungeon/DungeonChallenge.ts'
import {dungeonTables} from '../core/template/BattleTables.ts'

/**
 * 副本进度和固定敌阵预览. 预览可以查看尚未解锁的关卡.
 */
export function dungeonCommand(
    command: string,

    reject: (message: string, errorCode?: FailureCode) => string,
    tables: DungeonTables = dungeonTables,
    combat?: CombatTables,
    format: 'text' | 'json' | 'compact' = 'text'
) {
    if (/^(catalog|cat) (dungeon|dgn)$/.test(command)) {
        return tables.DungeonTemplate.map(
            row => row.Id + '  玩法 ' + row.Type + '  ' + row.Desc + '  ' + row.BattleCount + ' 场'
        ).join('\n')
    }
    function execute(req: AdventureReq) {
        const result = adventure(req, tables, combat)
        if (!result.success) return reject(result.message, result.errorCode)
        const {battles, message} = result.data
        if (format !== 'text') {
            const {response} = result.data
            if (format === 'compact' && 'Series' in response) {
                const name = getGameOverview()!.name
                const Combats = battles.map(({result}) => compactReport(result, name))
                return JSON.stringify({
                    ...response,
                    Series: {...response.Series, Combats},
                    Combat: Combats.at(-1) ?? null
                })
            }
            return JSON.stringify(response)
        }
        return [
            ...battles.map(
                ({result}, i) =>
                    '第 ' +
                    (i + 1) +
                    ' 场  ' +
                    (result.Timeout ? '超时' : result.PlayerWon ? '胜利' : '失败') +
                    '  ' +
                    result.Duration.toFixed(2) +
                    ' 秒'
            ),
            message
        ].join('\n')
    }
    if (/^(tower|twr)( show| sh)?$/.test(command)) {
        const tower = getGameOverview()?.tower
        if (!tower) return reject('请先创建或加载存档')
        return (
            '主线第 ' +
            tower.Level +
            ' 层  当前路线 ' +
            (tower.NodeIds.join('、') || '无') +
            '  已选 ' +
            (tower.SelectedNodeIds.join('、') || '无')
        )
    }
    if (/^(tower|twr) (gen|generate)$/.test(command)) return execute({generateRoute: true})
    const run = /^(tower|twr|dungeon|dgn) (run|sweep|swp) (\d+)(?: (-?\d+))?$/.exec(command)
    if (run) {
        const id = Number(run[3])
        const tower = run[1] === 'tower' || run[1] === 'twr'
        if (run[2] === 'run') {
            const seed = Number(run[4] ?? 0)
            return execute(tower ? {nodeId: id, seed} : {dungeonId: id, seed})
        }
        if (!tower) return execute({dungeonId: id, count: Number(run[4] ?? 1)})
    }
    const preview = /^(?:tower|twr) (?:preview|pre) (\d+)$/.exec(command)
    const match = preview ? ['', 'pre', preview[1]] : /^(?:dungeon|dgn) (preview|pre|progress|prg) (\d+)$/.exec(command)
    if (!match) return
    const id = Number(match[2])
    if (match[1] === 'progress' || match[1] === 'prg') {
        const result = getProgress({type: id})
        return result.success
            ? '玩法 ' + id + '  解锁至第 ' + result.data.UnlockedLevel + ' 层  已通关 ' + result.data.ClearedIds.length
            : reject(result.message, result.errorCode)
    }
    const result = getChallenge(preview ? {nodeId: id} : {dungeonId: id}, tables)
    if (!result.success) return reject(result.message, result.errorCode)
    if (format !== 'text') {
        const dungeonId = preview ? tables.TowerNodeTemplate.find(row => row.Id === id)!.DungeonId : id
        return JSON.stringify(getChallengePreview(SaveManager.inst().getSnapshot()!.DungeonBattleMap[dungeonId]!))
    }
    return result.data
        .map(
            row =>
                '第 ' +
                row.index +
                ' 场  ' +
                row.theme +
                ' #' +
                row.groupId +
                '  等级 ' +
                row.rate +
                '%\n' +
                row.monsters.map(monster => monster.name + ' Lv.' + monster.level + ' #' + monster.id).join('、')
        )
        .join('\n')
}

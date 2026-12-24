import {getVanillaTables} from '../../../gameplay/template/TemplateManager.ts'
import {PlayerManager} from '../../../gameplay/player/PlayerManager.ts'
import {AdventureText} from '../../../gameplay/dungeon/AdventureText.ts'
import {TowerManager} from '../../../gameplay/tower/TowerManager.ts'
import {DungeonManager, type DungeonTables} from '../../../gameplay/dungeon/DungeonManager.ts'
import type {ErrorCode} from '../../../gameplay/defines/ErrorCode.ts'
import {compactReport} from './ReportCommand.ts'
import type {CombatTables} from '../../../gameplay/combat/scenario/CombatScenario.ts'

/**
 * 副本进度和固定敌阵预览. 预览可以查看尚未解锁的关卡.
 */
export function dungeonCommand(
    command: string,

    reject: (message: string, errorCode?: ErrorCode) => string,
    tables: DungeonTables = getVanillaTables(),
    combat?: CombatTables,
    format: 'text' | 'json' | 'compact' = 'text'
) {
    if (/^(catalog|cat) (dungeon|dgn)$/.test(command)) {
        return tables.DungeonTemplate.map(
            row => row.Id + '  玩法 ' + row.Type + '  ' + row.Desc + '  ' + row.BattleCount + ' 场'
        ).join('\n')
    }
    const dungeon = DungeonManager.inst()
    const towerManager = TowerManager.inst()
    function battle(result: ReturnType<DungeonManager['run'] | TowerManager['runCurrent']>, towerLevel?: number) {
        if (!result.success) return reject(result.message, result.errorCode)
        const {data: response, battles} = result
        if (format !== 'text') {
            if (format === 'compact') {
                const name = PlayerManager.inst().getGameOverview()!.name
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
            AdventureText.battle(result, response.Series.PlayerWon, towerLevel)
        ].join('\n')
    }
    if (/^(tower|twr)( show| sh)?$/.test(command)) {
        const tower = PlayerManager.inst().getGameOverview()?.tower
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
    if (/^(tower|twr) (gen|generate)$/.test(command)) {
        const result = towerManager.generateLevel({}, tables)
        if (!result.success) return reject(result.message, result.errorCode)
        return format === 'text'
            ? '第 ' + result.data.Level + ' 层路线 ' + result.data.NodeIds.join('、')
            : JSON.stringify(result.data)
    }
    const run = /^(tower|twr|dungeon|dgn) (run|sweep|swp) (\d+)(?: (-?\d+))?$/.exec(command)
    if (run) {
        const id = Number(run[3])
        const tower = run[1] === 'tower' || run[1] === 'twr'
        if (run[2] === 'run') {
            const seed = Number(run[4] ?? 0)
            if (!tower) return battle(dungeon.run({dungeonId: id, seed}, tables, combat))
            const result = towerManager.runCurrent({nodeId: id, seed}, tables, combat)
            if (!result.success) return reject(result.message, result.errorCode)
            return battle(result, result.data.Tower.Level - 1)
        }
        if (!tower) {
            const result = dungeon.sweep({dungeonId: id, count: Number(run[4] ?? 1)}, tables)
            if (!result.success) return reject(result.message, result.errorCode)
            return format === 'text' ? AdventureText.sweep(result.data, result.rewards) : JSON.stringify(result.data)
        }
    }
    const preview = /^(?:tower|twr) (?:preview|pre) (\d+)$/.exec(command)
    const match = preview ? ['', 'pre', preview[1]] : /^(?:dungeon|dgn) (preview|pre|progress|prg) (\d+)$/.exec(command)
    if (!match) return
    const id = Number(match[2])
    if (match[1] === 'progress' || match[1] === 'prg') {
        const result = dungeon.getProgress({type: id})
        return result.success
            ? '玩法 ' + id + '  解锁至第 ' + result.data.UnlockedLevel + ' 层  已通关 ' + result.data.ClearedIds.length
            : reject(result.message, result.errorCode)
    }
    const result = preview
        ? towerManager.getChallenge({nodeId: id}, tables)
        : dungeon.getChallenge({dungeonId: id}, tables)
    if (!result.success) return reject(result.message, result.errorCode)
    if (format !== 'text') return JSON.stringify(result.data)
    return dungeon
        .describeChallenge(result.data, tables)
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

import {RosterAction} from '../core/defines/GameplayActions.ts'
import type {FailureCode} from '../core/defines/ErrorCode.ts'
import type {RosterReq} from '../core/contracts/UnitContracts.ts'
import type {GameSession} from '../core/GameSession.ts'

/**
 * 解析角色, 养成, 卡池和阵容的完整命令与简写.
 */
export function rosterCommand(
    command: string,
    session: GameSession,
    reject: (message: string, errorCode?: FailureCode) => string,
    json = false
) {
    const [group, verb, ...args] = command.split(' ')
    if (!group || !verb || !['unit', 'u', 'promote', 'pro', 'formation', 'frm', 'gm', 'draw', 'drw'].includes(group))
        return
    const current = session.getOverview()
    if (!current) return reject('请先创建或加载存档')
    const invalid = () => reject('参数无效, 输入 help 查看用法')
    const numeric = (value: string) => /^\d+$/.test(value)
    const unitId = Number(args[0])
    function change(req: RosterReq) {
        const result = session.roster.changeRoster(req)
        if (json && result.success && result.conversion) return JSON.stringify(result.conversion)
        if (json && result.success && result.response) return JSON.stringify(result.response)
        return result.success ? result.data : reject(result.message, result.errorCode)
    }
    const units = current.units
    type Unit = (typeof units)[number]
    const describe = (row: Unit) =>
        '#' +
        row.id +
        '  ' +
        row.name +
        '  Lv.' +
        row.level +
        '/' +
        row.maxLevel +
        '  ' +
        row.star +
        '★  阶段 ' +
        row.stage +
        '  命座 ' +
        row.constellation +
        '  重复 ' +
        row.duplicates
    if (group === 'unit' || group === 'u') {
        if (!args.length && ['list', 'ls'].includes(verb)) return units.map(describe).join('\n') || '暂无角色'
        if (!args.every(numeric)) return invalid()
        if (args.length === 1 && ['show', 'sh'].includes(verb)) {
            const unit = units.find(row => row.id === unitId)
            return unit ? describe(unit) : reject('单位不存在')
        }
        if (args.length === 1 && ['remove', 'rm'].includes(verb))
            return change({action: RosterAction.RemoveUnit, unitId})
        if (args.length >= 1 && args.length <= 2 && ['create', 'new'].includes(verb)) {
            return change({action: RosterAction.CreateUnit, templateId: unitId, count: Number(args[1] ?? 1)})
        }
    }
    if (
        group === 'gm' &&
        ['execute', 'exe'].includes(verb) &&
        args.length === 3 &&
        ['duplicate', 'dup'].includes(args[0]!) &&
        args.slice(1).every(numeric)
    ) {
        return change({action: RosterAction.Duplicate, unitId: Number(args[1]), count: Number(args[2])})
    }
    if (group === 'promote' || group === 'pro') {
        if (!args[0] || !numeric(args[0])) return invalid()
        if (args.length === 1) {
            if (['stage', 'stg'].includes(verb)) return change({action: RosterAction.Stage, unitId})
            if (['quality', 'qua'].includes(verb)) return change({action: RosterAction.Quality, unitId})
            if (['constellation', 'con'].includes(verb)) return change({action: RosterAction.Constellation, unitId})
        }
        if (args.length === 2) {
            if (['compose', 'cmp'].includes(verb) && args[1]!.split(',').every(numeric)) {
                return change({
                    action: RosterAction.Compose,
                    composeTemplateId: unitId,
                    materialUnitIds: args[1]!.split(',').map(Number)
                })
            }
            if (!numeric(args[1]!)) return invalid()
            if (['level', 'lvl'].includes(verb))
                return change({action: RosterAction.Level, unitId, targetLevel: Number(args[1])})
            if (['convert', 'cvt'].includes(verb))
                return change({action: RosterAction.Convert, unitId, count: Number(args[1])})
        }
    }
    if (group === 'formation' || group === 'frm') {
        if (!args[0] || !numeric(args[0])) return invalid()
        const type = Number(args[0])
        const teams = current.teams.filter(team => team.type === type)
        if (verb === 'set' && args.length === 2) args.splice(1, 0, '1')
        if (verb === 'set' && args.length === 3 && numeric(args[1]!)) {
            const positions: Record<number, number> = {}
            for (const spec of args[2]!.split(',')) {
                if (!/^\d+:\d+$/.test(spec)) return invalid()
                const [slot, id] = spec.split(':').map(Number)
                if (Object.hasOwn(positions, slot!)) return reject('布阵位置重复')
                positions[slot!] = id!
            }
            return change({action: RosterAction.Formation, type, teamIndex: Number(args[1]), positions})
        }
        if (args.length === 1 && ['show', 'sh'].includes(verb)) {
            return (
                teams
                    .map(
                        team =>
                            '第 ' +
                            team.index +
                            ' 队  ' +
                            Object.entries(team.positions)
                                .map(([key, id]) => key + ':' + id)
                                .join(',')
                    )
                    .join('\n') || reject('尚未设置布阵')
            )
        }
        if (args.length <= 2 && ['units', 'u'].includes(verb)) {
            const team = teams.find(row => row.index === Number(args[1] ?? 1))
            return (
                Object.values(team?.positions ?? {})
                    .map(id => describe(units.find(unit => unit.id === id)!))
                    .join('\n') || reject('尚未设置布阵')
            )
        }
    }
    if (group === 'draw' || group === 'drw') {
        const options = args.filter(arg => arg !== '--allow-diamond')
        if (!options.every(numeric) || options.length > 2) return invalid()
        const poolId = Number(options[0] ?? 0)
        if (['show', 'sh'].includes(verb) && args.length <= 1) {
            const pool = current.pools.find(row => row.id === (poolId || current.poolId))
            return pool
                ? pool.name + '  累计 ' + pool.total + '  四星保底计数 ' + pool.four + '  五星保底计数 ' + pool.five
                : reject('卡池不存在')
        }
        if (verb === 'one' || verb === 'ten')
            return change({
                action: RosterAction.Draw,
                count: verb === 'one' ? 1 : 10,
                poolId,
                ticketItemId: Number(options[1] ?? 0),
                allowDiamond: args.includes('--allow-diamond')
            })
    }
    return invalid()
}

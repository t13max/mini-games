import {PlayerManager} from '../../../gameplay/player/PlayerManager.ts'
import type {RejectCommand} from '../core/CommandDispatcher.ts'

/**
 * 领取开局角色或显示当前进度.
 */
export function playerCommand(command: string, reject: RejectCommand) {
    const select = /^(?:starter select|sta sel) (\d+)$/.exec(command)
    if (select) {
        const result = PlayerManager.inst().selectStarterUnit({templateId: Number(select[1])})
        return result.success
            ? '已领取开局角色和奖励，实例 ID ' + result.data
            : reject(result.message, result.errorCode)
    }
    const current = PlayerManager.inst().getGameOverview()
    if (['save show', 'sv sh', 'unit', 'inventory list', 'inv ls'].includes(command)) {
        if (!current) return reject('尚未加载存档，请用 save create Cli 或 save load <名称>')
        if (command.startsWith('u'))
            return current.units.map(u => u.id + '  ' + u.name + '  Lv.' + u.level).join('\n') || '暂无角色'
        if (command.startsWith('inv'))
            return current.items.map(i => i.id + '  ' + i.name + ' × ' + i.count).join('\n') || '背包为空'
        return [
            current.name,
            'seed=' + current.seed,
            '第' + current.day + '天',
            '体力 ' + current.stamina,
            '阵容 ' + current.formations,
            current.selected ? '已选角' : '待选角'
        ].join('  ')
    }
    if (['player overview', 'player show'].includes(command)) {
        if (!current) return reject('请先创建或加载存档')
        return [
            current.name,
            '角色 ' + current.unitCount,
            '战力 ' + current.power,
            '头像 ' + current.avatarUnitTemplateId
        ].join('  ')
    }
}

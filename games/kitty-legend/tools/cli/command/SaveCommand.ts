import {SaveManager} from '../../../gameplay/save/SaveManager.ts'
import {readFileSync, writeFileSync} from 'node:fs'
import type {RejectCommand} from '../core/CommandDispatcher.ts'

/**
 * 管理存档和文件导入导出.
 */
export function saveCommand(command: string, reject: RejectCommand, isScript: boolean) {
    if (['save list', 'sv ls'].includes(command))
        return (
            SaveManager.inst()
                .list()
                .map(slot => slot.name + '  seed=' + slot.seed)
                .join('\n') || '暂无存档'
        )
    if (['save write', 'sv wr'].includes(command)) {
        const result = SaveManager.inst().writeCurrent()
        return result.success ? '已保存 ' + result.data : reject(result.message, result.errorCode)
    }
    const transfer = /^(?:save|sv) (import|export|delete|del) (.+)$/.exec(command)
    if (transfer) {
        const path = transfer[2]!
        if (transfer[1] === 'export') {
            if (isScript) return reject('脚本事务内无法导出外部文件')
            const result = SaveManager.inst().exportSave()
            if (!result.success) return reject(result.message, result.errorCode)
            writeFileSync(path, result.data, {flag: 'wx'})
            return '已导出 ' + path
        }
        const importing = transfer[1] === 'import'
        const result = importing
            ? SaveManager.inst().importSave({json: readFileSync(path, 'utf8')})
            : SaveManager.inst().delete({name: path})
        return result.success
            ? (importing ? '已导入 ' : '已删除 ') + result.data
            : reject(result.message, result.errorCode)
    }
    const create = /^(?:save create|sv new) (\S+)(?: (-?\d+))?$/.exec(command)
    if (create) {
        const seed = create[2] === undefined ? Date.now() | 0 : Number(create[2])
        const result = SaveManager.inst().create({name: create[1]!, seed})
        return result.success ? '已创建 ' + result.data + '  seed=' + seed : reject(result.message, result.errorCode)
    }
    const load = /^(?:save load|sv ld) (\S+)$/.exec(command)
    if (load) {
        const result = SaveManager.inst().load({name: load[1]!})
        return result.success ? '已加载 ' + result.data : reject(result.message, result.errorCode)
    }
}

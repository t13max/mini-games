import {GmManager} from '../../../gameplay/gm/GmManager.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import type {RejectCommand} from '../core/CommandDispatcher.ts'

/**
 * 执行本地调试命令.
 */
export function gmCommand(command: string, reject: RejectCommand, json: boolean) {
    const tables = TemplateManager.inst().tables
    const gm = /^gm (?:execute|exe) (.+)$/.exec(command)
    if (gm || ['gm list', 'gm ls'].includes(command)) {
        const result = GmManager.inst().execute({commandLine: gm?.[1] ?? 'help'}, tables)
        if (!result.success) return reject(result.message, result.errorCode)
        if (json && gm) return JSON.stringify(result.data)
        if (Array.isArray(result.data.Data) && (!gm || /^(help|h)$/.test(gm[1]!))) {
            return GmManager.inst()
                .getCommands()
                .map(row => row.usage + '  ' + row.description)
                .join('\n')
        }
        return typeof result.data.Data === 'string' ? result.data.Data : JSON.stringify(result.data.Data)
    }
}

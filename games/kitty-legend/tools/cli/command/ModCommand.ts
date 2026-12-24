import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {ModManager} from '../../../gameplay/mod/ModManager.ts'
import {templateTypes} from '../../../gameplay/template/Templates.ts'
import {ErrorCode} from '../../../gameplay/defines/ErrorCode.ts'
import vanilla from '../../../mods/vanilla/mod.json'
import type {openModsAsync} from '../mod/ModLoader.ts'
import type {RejectCommand} from '../core/CommandDispatcher.ts'
type Content = Awaited<ReturnType<typeof openModsAsync>>

/**
 * 保存加载顺序或输出完整扩展信息.
 */
export function runModOptions(args: string[], json: boolean, content?: Content) {
    if (args[0] === 'mod' && args[1] === 'order') {
        if (!content) throw Error('请用 -m 指定 Mod 根目录')
        const result = ModManager.inst().setOrder({Ids: args.slice(2)}, content.saveOrder)
        if (!result.success) throw Object.assign(Error(result.message), {errorCode: ErrorCode[result.errorCode]})
        console.log(json ? JSON.stringify(ModManager.inst().getAll()) : '已保存 Mod 顺序, 下次启动生效')
        return true
    }
    if (args[0] === 'mod' && args[1] === 'list' && json) {
        console.log(JSON.stringify(ModManager.inst().getAll()))
        return true
    }
    return false
}

/**
 * 查询扩展和内容编号.
 */
export function modCommand(command: string, reject: RejectCommand, content?: Content) {
    const mods = content?.mods ?? [vanilla]
    const lookup = /^mod lookup (\w+) (\S+)$/.exec(command)
    if (lookup) {
        const key = (lookup[1] + ':' + lookup[2]).toLowerCase()
        const table =
            content &&
            (Object.keys(templateTypes) as (keyof typeof templateTypes)[]).find(
                name => name.toLowerCase() === lookup[1]!.toLowerCase()
            )
        const id = table && TemplateManager.inst().getByKey(templateTypes[table], lookup[2]!)?.Id
        if (!id) return reject('未找到内容, 请检查 -m 路径及带命名空间的 Key')
        return key + '  ' + id
    }
    if (['mod', 'mod list', 'mod ls'].includes(command))
        return mods.map(mod => mod.id + '  ' + mod.name + '  ' + mod.version).join('\n')
}

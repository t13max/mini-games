import {BuffEffectTemplate} from './BuffEffectTemplate.ts'
import {templateName, tableSchema, type TemplateType} from './TemplateRegistry.ts'
import {isTableValue, validateEffect} from './TableValidator.ts'

/**
 * 原版与扩展共用行校验和实例化. 只有扩展允许留空编号交给注册表分配.
 */
export function loadTemplate<T extends TemplateType>(type: T, input: unknown, isMod = false): InstanceType<T>[] {
    const name = templateName(type)
    const ids = new Set<number>()
    if (!Array.isArray(input)) throw Error(name + ' 必须是数组')
    const schema = tableSchema[name]
    const columns = Object.entries(schema)
    return input.map((entry, index) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw Error(name + ' 行格式无效')
        const row: Record<string, unknown> = {Id: 0, Key: '', ...entry}
        for (const [field, columnType] of columns) {
            if (!isTableValue(row[field], columnType))
                throw Error(name + '[' + index + '].' + field + ' 缺失或类型错误')
        }
        for (const key of Object.keys(row)) if (!Object.hasOwn(schema, key)) throw Error(name + ' 未知字段 ' + key)
        const template = Object.assign(new type(), row)
        if (template.Id < 0 || (!template.Id && !template.Key.trim())) throw Error(name + ' 需要正整数 Id 或稳定 Key')
        if (!isMod && !template.Id) throw Error(name + ' 缺少原版 Id')
        if (template.Id && ids.has(template.Id)) throw Error(name + ' 重复 Id ' + template.Id)
        ids.add(template.Id)
        if (template instanceof BuffEffectTemplate) validateEffect(template)
        return template as InstanceType<T>
    })
}

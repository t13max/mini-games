import {IntListConverter} from '../../framework/converter/IntListConverter.ts'
import {loadTemplate} from '../../gameplay/template/TemplateManager.ts'
import {tableSchema, templateTypes, type Tables} from '../../gameplay/template/Templates.ts'
import {readWorkbookAsync} from './Workbook.ts'
import {validateCrossTableRules} from '../../gameplay/template/TableValidator.ts'

const intList = new IntListConverter()
type Schema = typeof tableSchema

function parseCell(text: string, type: string, location: string): string | number | number[] | string[] {
    if (type === 'string') return text
    if (type === 'string[]') return text ? text.split(',').map(v => v.trim()) : []
    if (type === 'int[]') {
        try {
            return intList.readJson(text)
        } catch (error) {
            throw Error(location + ' ' + (error instanceof Error ? error.message : String(error)))
        }
    }
    if (!text) return 0
    if (type === 'int') return parseInt32(text)
    if ((type === 'float' || type === 'double') && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
        const n = Number(text)
        if (Number.isFinite(Math.fround(n))) {
            if (type === 'double') return n
            // 输出能恢复相同单精度值的最短十进制, 对齐原版 JSON.
            const value = Math.fround(n)
            for (let precision = 1; precision <= 9; precision++) {
                const candidate = Number(value.toPrecision(precision))
                if (Math.fround(candidate) === value) return candidate
            }
        }
    }
    throw Error(location + ' 无法解析为 ' + type + ': ' + text)

    function parseInt32(value: string) {
        if (!/^[+-]?\d+$/.test(value) || (Number(value) | 0) !== Number(value))
            throw Error(location + ' 非法整数 ' + value)
        return Number(value)
    }
}

/**
 * 跳过说明行和注释列, 校验表头及可选类型行. 空 Id 行不参与导出.
 */
export function compileSheet(name: keyof Schema, rows: Map<number, Map<string, string>>) {
    const schema = new Map(Object.entries(tableSchema[name]))
    const fields = new Map([...schema.keys()].map(field => [field.toLowerCase(), field]))
    const header = [...rows].find(([, row]) => row.get('A') && !row.get('A')!.startsWith('#'))
    if (!header) throw Error(name + ' 缺少表头')
    const [line, cells] = header
    const columns = new Map<string, string>()
    for (const [col, label] of cells) {
        if (!label || label.startsWith('#')) continue
        const field = fields.get(label.toLowerCase())
        if (!field || columns.has(field)) throw Error(name + '!' + col + line + ' 未知或重复的列 ' + label)
        columns.set(field, col)
    }
    for (const field of schema.keys()) if (!columns.has(field)) throw Error(name + ' 缺少列 ' + field)
    const idCol = columns.get('Id')!
    const types = rows.get(line + 1)
    const hasTypes = types?.get(idCol)?.toLowerCase() === 'int'
    const definitions = Array.from(columns, ([field, col]) => {
        const expected = schema.get(field)!
        const type = hasTypes ? types?.get(col)?.toLowerCase() : expected
        if (!type || (type !== expected && !(expected === 'float' && type === 'double'))) {
            throw Error(name + '!' + col + (line + 1) + ' 类型应为 ' + expected)
        }
        return {field, col, type}
    })
    const ids = new Set<number>()
    const output = []
    for (const [index, row] of rows) {
        if (index <= line + Number(hasTypes) || !row.get(idCol)) continue
        const record = Object.fromEntries(
            definitions.map(({field, col, type}) => [
                field,
                parseCell(row.get(col) ?? '', type, name + '!' + col + index)
            ])
        )
        const id = record.Id
        if (typeof id !== 'number' || id <= 0 || ids.has(id))
            throw Error(name + '!' + idCol + index + ' Id 无效或重复: ' + id)
        ids.add(id)
        output.push(record)
    }
    return output
}

/**
 * 一次性校验整份工作簿, 失败时不发布任何表.
 */
export async function compileWorkbookAsync(file: URL) {
    const sheets = await readWorkbookAsync(file)
    const names = Object.keys(tableSchema) as (keyof Schema)[]
    for (const name of sheets.keys()) if (!Object.hasOwn(tableSchema, name)) throw Error('未知工作表 ' + name)
    const tables = Object.fromEntries(
        names.map(name => {
            const rows = sheets.get(name)
            if (!rows) throw Error('缺少工作表 ' + name)
            return [name, loadTemplate(templateTypes[name], compileSheet(name, rows))]
        })
    ) as Tables
    validateCrossTableRules(tables)
    return tables
}

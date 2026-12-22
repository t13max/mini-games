import {readFile} from 'node:fs/promises'
import {posix} from 'node:path'
import {unzipSync, strFromU8} from 'fflate'
import {SaxesParser} from 'saxes'

/**
 * 只读取配置使用的单元格文本. 支持带前缀及默认命名空间的 Open XML,
 * 不启动 Excel, 不写回宽高, 格式或公式.
 */
export async function readWorkbookAsync(file: URL) {
    const archive = unzipSync(await readFile(file), {
        filter: entry => entry.name.startsWith('xl/') && /\.(xml|rels)$/.test(entry.name)
    })
    function parse(path: string, setup: (parser: SaxesParser<{xmlns: true}>) => void) {
        const bytes = archive[path]
        if (!bytes) throw Error('工作簿缺少 ' + path)
        const parser = new SaxesParser({xmlns: true})
        setup(parser)
        parser.write(strFromU8(bytes)).close()
    }

    const paths = new Map<string, string>()
    parse('xl/_rels/workbook.xml.rels', p =>
        p.on('opentag', ({local, attributes: a}) => {
            if (local === 'Relationship' && a.Id && a.Target) {
                paths.set(a.Id.value, posix.resolve('/xl', a.Target.value).slice(1))
            }
        })
    )
    const sheets = new Map<string, string>()
    parse('xl/workbook.xml', p =>
        p.on('opentag', ({local, attributes: a}) => {
            if (local !== 'sheet') return
            const name = a.name?.value
            if (name?.startsWith('_')) return
            const path = paths.get(Object.values(a).find(attr => attr.local === 'id')?.value ?? '')
            if (!name || !path || sheets.has(name)) throw Error('无效或重复的工作表 ' + name)
            sheets.set(name, path)
        })
    )

    const strings: string[] = []
    if (archive['xl/sharedStrings.xml'])
        parse('xl/sharedStrings.xml', p => {
            let value = ''
            let text = false
            p.on('opentag', ({local}) => {
                if (local === 'si') value = ''
                text = local === 't'
            })
            p.on('text', part => {
                if (text) value += part
            })
            p.on('closetag', ({local}) => {
                text = false
                if (local === 'si') strings.push(value)
            })
        })

    const result = new Map<string, Map<number, Map<string, string>>>()
    for (const [name, path] of sheets) {
        const rows = new Map<number, Map<string, string>>()
        parse(path, p => {
            let ref = '',
                type = '',
                value = '',
                read = false,
                formula = false
            p.on('opentag', ({local, attributes: a}) => {
                if (local === 'c') {
                    ref = a.r?.value ?? ''
                    type = a.t?.value ?? 'n'
                    value = ''
                    formula = false
                }
                if (local === 'f') formula = true
                read = local === 'v' || local === 't'
            })
            p.on('text', part => {
                if (read) value += part
            })
            p.on('closetag', ({local}) => {
                read = false
                if (local !== 'c') return
                const [, col, line] = /^([A-Z]+)(\d+)$/.exec(ref) ?? []
                if (!col || !line || type === 'e' || (formula && !value))
                    throw Error(name + '!' + ref + ' 单元格无效或公式未计算')
                if (!value) return
                const content = type === 's' ? strings[Number(value)] : value
                if (content === undefined) throw Error(name + '!' + ref + ' 共享字符串引用无效')
                const row = rows.get(Number(line)) ?? new Map<string, string>()
                row.set(col, content.trim())
                rows.set(Number(line), row)
            })
        })
        result.set(name, rows)
    }
    return result
}

import {fileURLToPath} from 'node:url'
import {compileWorkbookAsync} from './TableCompiler.ts'
import {replaceOutputAsync} from './TableOutput.ts'

const mode = process.argv[2]
if (mode !== 'check' && mode !== 'export') throw Error('请指定 check 或 export')
const tables = await compileWorkbookAsync(new URL('../../tables/GameTemplate.xlsx', import.meta.url))
const changed = await replaceOutputAsync(
    fileURLToPath(new URL('../../mods/vanilla/', import.meta.url)),
    tables,
    mode === 'export'
)
const count = Object.values(tables).reduce((sum, rows) => sum + rows.length, 0)
console.log(`校验通过, 共 ${Object.keys(tables).length} 张表, ${count} 行. 已更新 ${changed.length} 张表.`)

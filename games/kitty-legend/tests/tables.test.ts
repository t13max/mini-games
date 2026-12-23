import {getVanillaTables, loadTemplate} from '../gameplay/template/TemplateManager.ts'
import {UnitTemplate, templateTypes} from '../gameplay/template/Templates.ts'
import {expect, it} from 'vitest'
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {compileSheet, compileWorkbookAsync} from '../tools/tables/TableCompiler.ts'
import {replaceOutputAsync} from '../tools/tables/TableOutput.ts'
import {validateCrossTableRules} from '../gameplay/template/TableValidator.ts'

it('跳过说明, 注释列和空 Id 行, 兼容无类型行, 拒绝重复和非法值', () => {
    const rows = new Map([
        [1, new Map([['A', '#Id']])],
        [
            2,
            new Map([
                ['A', 'id'],
                ['B', 'Key'],
                ['C', 'UnitId'],
                ['D', 'RewardId'],
                ['E', '#注释']
            ])
        ],
        [3, new Map([['C', '跳过']])],
        [
            4,
            new Map([
                ['A', '1'],
                ['C', '1001'],
                ['D', '70001']
            ])
        ]
    ])
    const run = () => compileSheet('StarterUnitTemplate', rows)
    expect(run()).toEqual([{Id: 1, Key: '', UnitId: 1001, RewardId: 70001}])
    rows.set(5, new Map([['A', '1']]))
    expect(run).toThrow('重复')
    rows.set(5, new Map([['A', '2147483648']]))
    expect(run).toThrow('非法整数')
    rows.set(
        3,
        new Map([
            ['A', 'int'],
            ['B', 'int']
        ])
    )
    expect(run).toThrow('类型')
})

it('完整工作簿支持导出, 对照, 拒绝无效卡池且保护原目录', async () => {
    const tables = await compileWorkbookAsync(new URL('../tables/GameTemplate.xlsx', import.meta.url))
    const dir = await mkdtemp(join(tmpdir(), 'kitty-tables-'))
    const target = join(dir, 'tables')
    try {
        await mkdir(target)
        expect(await replaceOutputAsync(dir, tables, true)).toHaveLength(36)
        expect(await replaceOutputAsync(dir, tables, false)).toEqual([])
        const file = join(target, 'UnitTemplate.json')
        const before = await readFile(file, 'utf8')
        await writeFile(join(target, 'keep.txt'), 'keep')
        await expect(replaceOutputAsync(dir, tables, true)).rejects.toThrow('未识别')
        expect(await readFile(file, 'utf8')).toEqual(before)
        expect(() => validateCrossTableRules({...tables, TrainingTemplate: []})).toThrow('TrainingTemplate')
        const entries = tables.DrawEntryTemplate.map((row, i) => (i ? row : {...row, Weight: row.Weight + 1}))
        expect(() => validateCrossTableRules({...tables, DrawEntryTemplate: entries})).toThrow('权重总和')
    } finally {
        await rm(dir, {recursive: true, force: true})
    }
}, 20000)

it('原版配置只加载一次, 全部模板按声明类型实例化', () => {
    const tables = getVanillaTables()
    expect(getVanillaTables()).toBe(tables)
    for (const [name, type] of Object.entries(templateTypes)) {
        const rows = tables[name as keyof typeof tables]
        for (const row of rows) expect(row).toBeInstanceOf(type)
    }
})

it('原版和 Mod 采用同一套字段校验, 只有 Mod 允许按 Key 分配编号', () => {
    const row = getVanillaTables().UnitTemplate[0]!
    for (const isMod of [false, true]) {
        expect(() => loadTemplate(UnitTemplate, [{...row, Hp: 'wrong'}], isMod)).toThrow('Hp')
        expect(() => loadTemplate(UnitTemplate, [row, row], isMod)).toThrow('重复 Id')
        expect(() => loadTemplate(UnitTemplate, [{...row, Extra: 1}], isMod)).toThrow('未知字段')
    }
    const added = {...row, Id: 0, Key: 'new-unit'}
    expect(() => loadTemplate(UnitTemplate, [added])).toThrow('原版 Id')
    expect(loadTemplate(UnitTemplate, [added], true)[0]).toBeInstanceOf(UnitTemplate)
})

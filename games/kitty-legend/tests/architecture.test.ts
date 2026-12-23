import {readFileSync, readdirSync} from 'node:fs'
import {basename, dirname, join, relative, resolve, sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import ts from 'typescript'
import {expect, it} from 'vitest'

const core = fileURLToPath(new URL('../', import.meta.url))
const sources = ['framework', 'gameplay'].flatMap(dir =>
    readdirSync(join(core, dir), {recursive: true, encoding: 'utf8'})
        .filter(file => file.endsWith('.ts'))
        .map(file => join(dir, file))
)

it('核心逻辑只引用核心模块和运行时数据, 不依赖宿主或工具', () => {
    const invalid: string[] = []
    for (const file of sources) {
        const full = join(core, file)
        const {importedFiles} = ts.preProcessFile(readFileSync(full, 'utf8'), true, true)
        for (const {fileName} of importedFiles) {
            if (!fileName.startsWith('.')) continue
            const target = relative(core, resolve(dirname(full), fileName))
                .split(sep)
                .join('/')
            if (target.startsWith('framework/')) continue
            if (
                file.startsWith('gameplay' + sep) &&
                (target.startsWith('gameplay/') ||
                    target === 'mods/vanilla/mod.json' ||
                    /^(mods\/vanilla\/tables|assets)\/.+\.json$/.test(target))
            )
                continue
            invalid.push(file + ' -> ' + target)
        }
    }
    expect(invalid).toEqual([])
})

it('请求和响应类型集中定义在 contracts', () => {
    const misplaced: string[] = []
    for (const file of sources) {
        if (file.startsWith(join('gameplay', 'contracts') + sep)) continue
        const code = readFileSync(join(core, file), 'utf8')
        if (!/(Req|Resp)\b/.test(code)) continue
        const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest)
        for (const node of source.statements) {
            if (!ts.isInterfaceDeclaration(node) && !ts.isTypeAliasDeclaration(node) && !ts.isClassDeclaration(node))
                continue
            const name = node.name?.text
            if (name && /(Req|Resp)$/.test(name)) misplaced.push(file + ' -> ' + name)
        }
    }
    expect(misplaced).toEqual([])
})

it('玩法管理器独立成文件, 具体游戏事件使用 Try 或 On 前缀', () => {
    for (const file of sources) {
        const name = file.split(sep).join('/')
        expect(basename(file)).toMatch(/^[A-Z]/)
        if (!name.endsWith('Manager.ts') && !name.startsWith('gameplay/') && !name.endsWith('event/Events.ts')) continue
        const source = ts.createSourceFile(file, readFileSync(join(core, file), 'utf8'), ts.ScriptTarget.Latest)
        if (name.endsWith('Manager.ts')) {
            expect(
                source.statements.some(
                    node => ts.isClassDeclaration(node) && node.name?.text === basename(file, '.ts')
                ),
                file
            ).toBe(true)
        }
        for (const node of source.statements) {
            if (
                !ts.isClassDeclaration(node) ||
                !node.name ||
                node.modifiers?.some(m => m.kind === ts.SyntaxKind.AbstractKeyword)
            )
                continue
            const type = node.name.text
            if (name.endsWith('event/Events.ts')) expect(type).toMatch(/^(On|Try)\w*Event$/)
            if (type.endsWith('Manager')) expect(basename(file)).toBe(type + '.ts')
        }
    }
})

it('协议目录只定义类型, CLI 命令模块使用统一的文件名', () => {
    for (const file of sources.filter(file => file.startsWith(join('gameplay', 'contracts') + sep))) {
        expect(basename(file)).toMatch(/^[A-Z]\w*Contracts\.ts$/)
        const source = ts.createSourceFile(file, readFileSync(join(core, file), 'utf8'), ts.ScriptTarget.Latest)
        for (const node of source.statements) {
            expect(
                ts.isInterfaceDeclaration(node) ||
                    ts.isTypeAliasDeclaration(node) ||
                    (ts.isImportDeclaration(node) && node.importClause?.isTypeOnly),
                file
            ).toBe(true)
        }
    }
    for (const file of readdirSync(join(core, 'cli'))) {
        if (!file.endsWith('.ts') || file === 'main.ts' || file === 'standalone.ts') continue
        expect(file).toMatch(/^[A-Z]\w+\.ts$/)
    }
})

it('网页子组件按功能放入 ui, 存储和渲染层不导入页面组件', () => {
    const web = join(core, 'web')
    const entries = readdirSync(web, {recursive: true, encoding: 'utf8'})
    for (const entry of entries) {
        const file = entry.split(sep).join('/')
        if (file.endsWith('.vue') && file !== 'App.vue') expect(file).toMatch(/^ui\/[a-z]+\/[A-Z]\w*\.vue$/)
        if (!file.endsWith('.ts') || file.startsWith('ui/') || file === 'main.ts') continue
        const {importedFiles} = ts.preProcessFile(readFileSync(join(web, file), 'utf8'), true, true)
        expect(
            importedFiles.some(dep => dep.fileName.endsWith('.vue')),
            file
        ).toBe(false)
    }
})

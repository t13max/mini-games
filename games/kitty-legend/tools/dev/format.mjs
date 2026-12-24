import {readFile, readdir, stat, writeFile} from 'node:fs/promises'
import {relative, resolve, extname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {format, resolveConfig} from 'prettier'
import ts from 'typescript'

const root = fileURLToPath(new URL('../../', import.meta.url))
const args = process.argv.slice(2)
const write = args.includes('--write')
const paths = args.filter(arg => !arg.startsWith('--'))
const defaults = [
    'framework',
    'gameplay',
    'example-mods',
    'assets/battles',
    'web',
    'tests',
    'tools',
    'eslint.config.mjs',
    'vite.config.ts',
    'vitest.config.ts'
]

// Prettier 会保留成员间的空行. 通过语法树定位成员和注释, 避免误改模板字符串中的文本.
function separateMembers(source, file, original) {
    const previous = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const layout = new Map()
    function collect(node) {
        if ((ts.isClassDeclaration(node) || ts.isEnumDeclaration(node)) && node.name) {
            const first = node.members[0]
            layout.set(node.name.text, {
                beforeFirst: first && /^\s*\n[ \t]*\n/.test(first.getFullText(previous)),
                inline: !node.getText(previous).includes('\n'),
                separateItems:
                    ts.isEnumDeclaration(node) &&
                    node.members.some(member => member.getFullText(previous).includes('\n') && member !== first),
                multilineConstructor:
                    ts.isClassDeclaration(node) &&
                    node.members.some(
                        member =>
                            ts.isConstructorDeclaration(member) &&
                            member.body &&
                            member.parameters[0]?.getFullText(previous).includes('\n')
                    )
            })
        }
        ts.forEachChild(node, collect)
    }
    collect(previous)
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const lines = source.split('\n')
    const breaks = new Set()
    // IDEA 允许简短的参数属性构造器同行排列. 只合并单行参数, 不移动注释或默认表达式.
    function compactConstructor(node) {
        if (!node.body || !node.parameters.length || layout.get(node.parent.name?.text)?.multilineConstructor) return
        const start = tree.getLineAndCharacterOfPosition(node.getStart(tree)).line
        const end = tree.getLineAndCharacterOfPosition(node.body.getStart(tree)).line
        if (start === end || !lines[start].endsWith('constructor(')) return
        const parts = lines.slice(start + 1, end)
        if (parts.length !== node.parameters.length || !parts.every(line => /^\s*[\w.<>[\]?: |,=]+$/.test(line))) return
        const text = lines[start] + parts.map(part => part.trim()).join(' ') + lines[end].trim()
        if (text.length > 128) return
        lines[start] = text
        lines.fill(null, start + 1, end + 1)
    }
    // 保留短枚举的单行或分行写法. 带编号或注释的枚举始终逐项展示.
    function compactEnum(node) {
        if (!/^enum \w+ \{[\s\w,]+\}$/.test(node.getText(tree).replace(/^export /, ''))) return
        const names = node.members.map(member => member.name.getText(tree)).join(', ')
        if (!names || names.length > 88 || layout.get(node.name.text)?.separateItems) return
        const start = tree.getLineAndCharacterOfPosition(node.getStart(tree)).line
        const end = tree.getLineAndCharacterOfPosition(node.end).line
        if (end <= start + 1) return
        if (layout.get(node.name.text)?.inline) {
            lines[start] += ' ' + names + ' }'
            lines.fill(null, start + 1, end + 1)
        } else {
            lines[start + 1] = lines[start + 1].match(/^\s*/)[0] + names
            lines.fill(null, start + 2, end)
        }
    }
    function visit(node) {
        if (ts.isConstructorDeclaration(node)) compactConstructor(node)
        if (ts.isEnumDeclaration(node)) compactEnum(node)
        if (ts.isClassLike(node) || ts.isInterfaceDeclaration(node) || ts.isEnumDeclaration(node)) {
            for (const [index, member] of node.members.entries()) {
                if (!index && !layout.get(node.name?.text)?.beforeFirst) continue
                if (ts.isEnumDeclaration(node) && !member.jsDoc?.length) continue
                const comment = ts.getLeadingCommentRanges(source, member.getFullStart())?.[0]
                const start = tree.getLineAndCharacterOfPosition(comment?.pos ?? member.getStart(tree)).line
                if (lines[start - 1]?.trim()) breaks.add(start)
            }
        }
        ts.forEachChild(node, visit)
    }
    visit(tree)
    for (const line of [...breaks].sort((a, b) => b - a)) lines.splice(line, 0, '')
    return lines.filter(line => line !== null).join('\n')
}

// 只改语法树中的文档注释, 避免改写字符串、正则或示例文本.
function expandDocs(source, file) {
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
    const ranges = []
    function visit(node) {
        for (const comment of node.jsDoc ?? []) {
            const raw = source.slice(comment.pos, comment.end)
            if (!raw.includes('\n') && raw.length > 4) ranges.push(comment)
        }
        ts.forEachChild(node, visit)
    }
    visit(tree)
    for (const {pos, end} of ranges.reverse()) {
        const text = source.slice(pos + 3, end - 2).trim()
        if (text) source = source.slice(0, pos) + '/**\n * ' + text + '\n */\n' + source.slice(end)
    }
    return source
}

async function formatSource(source, file) {
    const config = await resolveConfig(file)
    const formatScript = async code => {
        const formatted = await format(expandDocs(code, file), {...config, parser: 'typescript'})
        return separateMembers(formatted, file, code)
    }
    // 只格式化 Vue 的脚本, 保留模板和样式中的手工换行.
    if (extname(file) === '.vue') {
        const script = source.match(/<script\b[^>]*>([\s\S]*?)<\/script>/)
        if (!script) return source
        const body = await formatScript(script[1])
        return source.replace(script[0], () => script[0].replace(script[1], () => '\n' + body))
    }
    return formatScript(source)
}

async function processPath(file) {
    const name = relative(root, file)
    if (write && !paths.length && file === resolve(root, 'framework/bt')) return
    if (name.startsWith('..') || /(^|[\\/])(node_modules|dist|outputs|\.git)([\\/]|$)/.test(name))
        throw Error('路径不属于游戏源码 ' + name)
    if ((await stat(file)).isDirectory()) {
        for (const entry of await readdir(file, {withFileTypes: true})) {
            if (!entry.isSymbolicLink() && !['node_modules', 'dist', 'outputs', '.git'].includes(entry.name))
                await processPath(resolve(file, entry.name))
        }
        return
    }
    if (!/\.(ts|js|mjs|vue)$/.test(file)) return
    const source = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n')
    const formatted = await formatSource(source, file)
    if (source === formatted) return
    if (write) await writeFile(file, formatted)
    else process.exitCode = 1
    console.log(write ? '已格式化' : '需要格式化', name)
}

for (const path of paths.length ? paths : defaults) await processPath(resolve(root, path))

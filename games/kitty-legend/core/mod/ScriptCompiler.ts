import {SCRIPT_FIELDS, type ScriptHook} from './ScriptHooks.ts'
import {parse} from '@babel/parser'
import type {Expression} from '@babel/types'
import type {Formula, ScriptAction} from './ScriptMod.ts'

/**
 * 将有限的 JS 表达式转换成纯函数. 不执行源码, 不向脚本提供对象引用或全局变量.
 */
function compile(node: Expression, arg: string, allowed: readonly string[], depth = 0): Formula {
    if (depth > 16) throw Error('Mod 表达式嵌套超过 16 层')
    const child = (next: Expression) => compile(next, arg, allowed, depth + 1)
    switch (node.type) {
        case 'NumericLiteral':
        case 'StringLiteral':
        case 'BooleanLiteral':
            if (typeof node.value === 'number' && !Number.isFinite(node.value)) break
            return () => node.value
        case 'MemberExpression': {
            if (node.object.type !== 'Identifier' || node.object.name !== arg) break
            const property = node.property
            const key =
                node.computed && property.type === 'NumericLiteral'
                    ? String(property.value)
                    : !node.computed && property.type === 'Identifier'
                      ? property.name
                      : ''
            if (!allowed.includes(key)) break
            return values => values.get(key) ?? ''
        }
        case 'ConditionalExpression': {
            const test = child(node.test)
            const yes = child(node.consequent)
            const no = child(node.alternate)
            return values => (test(values) ? yes(values) : no(values))
        }
        case 'UnaryExpression': {
            const value = child(node.argument)
            if (node.operator === '!') return fields => !value(fields)
            break
        }
        case 'BinaryExpression': {
            if (node.left.type === 'PrivateName') break
            const left = child(node.left)
            const right = child(node.right)
            switch (node.operator) {
                case '===':
                    return fields => left(fields) === right(fields)
                case '!==':
                    return fields => left(fields) !== right(fields)
                case '+':
                    return fields => {
                        const a = left(fields)
                        const b = right(fields)
                        if (typeof a === 'string' || typeof b === 'string')
                            return (String(a) + String(b)).slice(0, 2048)
                        return Number(a) + Number(b)
                    }
            }
        }
    }
    throw Error('不支持的 Mod 表达式: ' + node.type)
}

/**
 * 只允许顶层 mod.log, mod.command 和 mod.on 调用. 先校验整份脚本再装配服务.
 */
export function compileScript(source: string): ScriptAction[] {
    if (!source || source.length > 16384) throw Error('Mod 脚本为空或超过 16384 个字符')
    const {program} = parse(source, {sourceType: 'script'})
    if (program.interpreter || program.directives.length || !program.body.length || program.body.length > 32)
        throw Error('Mod 脚本需要 1 至 32 条 SDK 调用')
    return program.body.map(statement => {
        if (statement.type !== 'ExpressionStatement' || statement.expression.type !== 'CallExpression')
            throw Error('Mod 只允许 SDK 调用')
        const {callee, arguments: args} = statement.expression
        if (
            callee.type !== 'MemberExpression' ||
            callee.computed ||
            callee.object.type !== 'Identifier' ||
            callee.object.name !== 'mod' ||
            callee.property.type !== 'Identifier'
        )
            throw Error('非法 Mod 调用')
        const kind = callee.property.name
        const [first, callback] = args
        if (first?.type !== 'StringLiteral') throw Error('Mod SDK 首个参数必须是字符串')
        const name = first.value
        if (kind === 'log' && args.length === 1) return {kind, text: name}
        if (
            args.length !== 2 ||
            callback?.type !== 'ArrowFunctionExpression' ||
            callback.async ||
            callback.params.length !== 1 ||
            callback.params[0]?.type !== 'Identifier' ||
            callback.body.type === 'BlockStatement'
        )
            throw Error('Mod 回调必须是单参数表达式')
        const arg = callback.params[0].name
        if (kind === 'command' && /^[a-z][a-z0-9_-]{0,31}$/i.test(name)) {
            const allowed = ['length', ...Array.from({length: 16}, (_, index) => String(index))]
            return {kind, name, run: compile(callback.body, arg, allowed)}
        }
        if (kind === 'on' && Object.hasOwn(SCRIPT_FIELDS, name)) {
            const hook = name as ScriptHook
            return {kind, name: hook, run: compile(callback.body, arg, SCRIPT_FIELDS[hook])}
        }
        throw Error('未知 Mod 调用: ' + kind + ' ' + name)
    })
}

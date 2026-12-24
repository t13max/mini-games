import {aliases} from './CommandRegistry.ts'

const actions: Record<string, Record<string, string>> = {
    _: {ls: 'list', sh: 'show', new: 'create', rm: 'remove'},
    save: {ld: 'load', wr: 'write', del: 'delete'},
    inventory: {sub: 'consume'},
    equip: {put: 'wear', off: 'takeoff', up: 'enhance', pre: 'preset'},
    accessory: {put: 'wear', off: 'takeoff'},
    shop: {ref: 'refresh'},
    promote: {lvl: 'level', stg: 'stage', qua: 'quality', cvt: 'convert', cmp: 'compose', con: 'constellation'},
    reward: {pre: 'preview', get: 'receive'},
    dungeon: {pre: 'preview', prg: 'progress', swp: 'sweep'},
    report: {prs: 'parse'},
    tower: {gen: 'generate', pre: 'preview'},
    daily: {sig: 'sign', nxt: 'next'},
    starter: {sel: 'select'},
    gm: {exe: 'execute'},
    catalog: {
        u: 'unit',
        mon: 'monster',
        itm: 'item',
        rwd: 'reward',
        eq: 'equip',
        pre: 'preset',
        acc: 'accessory',
        set: 'suit',
        dgn: 'dungeon',
        eng: 'enemy-group',
        frm: 'formation',
        shp: 'shop',
        drw: 'draw',
        dre: 'draw-entry',
        gft: 'gift',
        rcg: 'recharge',
        cmp: 'compose',
        twr: 'tower',
        skl: 'skill',
        buf: 'buff'
    },
    formation: {u: 'units'}
}
const defaults: Record<string, string> = {
    save: 'list',
    unit: 'list',
    inventory: 'list',
    equip: 'list',
    accessory: 'list',
    shop: 'show',
    draw: 'show',
    tower: 'show',
    daily: 'show',
    starter: 'list',
    player: 'show',
    catalog: 'all',
    mod: 'list'
}

function lookup<T>(map: Record<string, T>, key: string) {
    return Object.hasOwn(map, key) ? map[key] : undefined
}

/**
 * 命令和动作不区分大小写, 保留参数, 存档名和文件路径的原始大小写.
 */
export function normalizeArgs(input: string[]) {
    const args = [...input]
    if (!args.length) return args
    const first = args[0]!.toLowerCase()
    if (first === '--battle' || first === '-b') {
        if (!args[1]) throw Error('缺少 --battle JSON 文件')
        return ['combat', 'run', ...args.slice(1)]
    }
    const command = lookup(aliases, first) ?? first
    args[0] = command
    if (args.length === 1) {
        const action = lookup(defaults, command)
        if (action) args.push(action)
    } else if (command !== 'battle') {
        const action = args[1]!.toLowerCase()
        args[1] = lookup(lookup(actions, command) ?? {}, action) ?? lookup(actions._!, action) ?? action
    }
    return args
}

/**
 * 提取全局选项, 保留命令参数的大小写.
 */
export function parseOptions(input: string[]) {
    let args = input.filter(arg => !['-q', '--quiet'].includes(arg))
    const json = args.includes('--json') || args.includes('-j')
    const compact = args.includes('--compact')
    args = args.filter(arg => !['-j', '--json', '--compact'].includes(arg))
    if (['--help', '-h'].includes(args[0] ?? '')) args[0] = 'help'
    const flag = args.findIndex(arg => arg === '--save' || arg === '-s')
    let name = 'Cli'
    if (flag !== -1) {
        const value = args[flag + 1]
        if (!value?.trim()) throw Error('缺少存档名')
        name = value
        args.splice(flag, 2)
    }

    const modFlag = args.findIndex(arg => arg === '-m' || arg === '--mods')
    let modPath: string | undefined
    if (modFlag >= 0) {
        modPath = args[modFlag + 1]
        if (!modPath) throw Error('缺少 Mod 路径')
        args.splice(modFlag, 2)
    }
    args = normalizeArgs(args)
    if (args[0] === 'shell') args = []
    return {args, name, modPath, json, compact}
}

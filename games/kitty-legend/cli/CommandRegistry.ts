import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import * as PathUtils from './PathUtils.ts'
import {loadTemplate} from '../gameplay/template/TemplateManager.ts'
import {templateTypes, templateName, type TemplateType, type Tables} from '../gameplay/template/Templates.ts'

const aliases: Record<string, string> = {
    h: 'help',
    sv: 'save',
    u: 'unit',
    inv: 'inventory',
    eq: 'equip',
    acc: 'accessory',
    frm: 'formation',
    shp: 'shop',
    drw: 'draw',
    rwd: 'reward',
    pro: 'promote',
    dgn: 'dungeon',
    cbt: 'combat',
    rpt: 'report',
    twr: 'tower',
    day: 'daily',
    gft: 'gift',
    rcg: 'recharge',
    sta: 'starter',
    ply: 'player',
    cat: 'catalog',
    scr: 'script',
    cli: 'shell'
}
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
const help: Record<string, string[]> = {
    help: ['help           h      显示全部一级命令'],
    save: [
        'list           ls     列出存档',
        'show           sh     显示当前存档',
        'create         new    创建存档: create <名称> [seed]',
        'load           ld     加载存档: load <名称>',
        'write          wr     写入当前存档',
        'delete         del    删除存档: delete <名称>',
        'import               导入单档 JSON: import <文件>',
        'export               导出当前存档: export <文件>'
    ],
    unit: [
        'list           ls     列出玩家角色',
        'show           sh     查看角色: show <实例ID>',
        'create         new    创建角色: create <模板ID> [数量]',
        'remove         rm     移除角色: remove <实例ID>'
    ],
    inventory: [
        'list           ls     列出背包道具',
        'show           sh     查看道具: show <模板ID>',
        'add            add    增加道具: add <模板ID> <数量>',
        'consume        sub    消耗道具: consume <模板ID> <数量>',
        'use            use    使用道具: use <模板ID> <数量>'
    ],
    equip: [
        'list           ls     列出装备',
        'create         new    创建装备: create <模板ID> [数量]',
        'preset         pre    按预设创建装备: preset <预设ID> [数量]',
        'wear           put    穿戴装备: wear <单位ID> <装备ID>',
        'takeoff        off    卸下装备: takeoff <单位ID> <槽位>',
        'enhance        up     强化装备: enhance <装备ID>',
        'remove         rm     移除装备: remove <装备ID>'
    ],
    accessory: [
        'list           ls     列出饰品',
        'create         new    创建饰品: create <模板ID> [数量]',
        'wear           put    穿戴饰品: wear <单位ID> <饰品ID>',
        'takeoff        off    卸下饰品: takeoff <单位ID> <饰品ID>',
        'remove         rm     移除饰品: remove <饰品ID>'
    ],
    formation: [
        'show           sh     查看阵容: show <玩法类型>',
        'units          u      查看阵容单位: units <玩法类型> [队伍序号]',
        'set            set    设置阵容: set <玩法类型> <队伍序号> <位置映射>'
    ],
    shop: [
        'show           sh     查看商店',
        'refresh        ref    刷新商店',
        'buy            buy    购买商品: buy <槽位>'
    ],
    draw: [
        'show           sh     查看卡池进度: show [卡池ID]',
        'one            one    单抽: one [卡池ID] [特殊券ID] [--allow-diamond]',
        'ten            ten    十连: ten [卡池ID] [特殊券ID] [--allow-diamond]'
    ],
    reward: ['preview        pre    预览奖励: preview <奖励ID>', 'receive        get    领取奖励: receive <奖励ID>'],
    promote: [
        'level          lvl    角色升级: level <实例ID> <目标等级>',
        'stage          stg    提升成长阶段: stage <实例ID>',
        'quality        qua    消耗星辉升星: quality <实例ID>',
        'convert        cvt    重复角色转星辉: convert <实例ID> <数量>',
        'compose        cmp    合成角色: compose <模板ID> <材料ID列表>',
        'constellation  con    提升命座: constellation <实例ID>'
    ],
    dungeon: [
        'progress       prg    查看进度: progress <玩法类型>',
        'preview        pre    查看固定敌阵: preview <副本ID>',
        'run            run    挑战副本: run <副本ID> [seed]',
        'sweep          swp    扫荡副本: sweep <副本ID> [次数]'
    ],
    combat: [
        'run            run       独立战斗: run <战斗JSON文件>',
        'verify         verify    机制验证: verify <用例JSON文件|all>',
        'saved                存档单挑: saved <单位实例ID>',
        'team                 队伍试战: team <玩法> <队号>'
    ],
    report: ['parse          prs    解析战报: parse <战报JSON文件> [readable|full]'],
    tower: [
        'show           sh     查看爬塔状态',
        'generate       gen    生成当前层节点',
        'preview        pre    查看节点固定敌阵: preview <节点ID>',
        'run            run    挑战节点: run <节点ID> [seed]'
    ],
    daily: [
        'show           sh     查看每日状态',
        'sign           sig    领取签到奖励',
        'next           nxt    进入下一游戏日'
    ],
    gift: ['buy            buy    使用钻石购买礼包: buy <礼包ID>'],
    recharge: ['buy            buy    模拟充值并获得钻石: buy <充值商品ID>'],
    starter: ['list           ls     列出开局角色', 'select         sel    选择开局角色: select <模板ID>'],
    player: ['show           sh     查看玩家综合进度'],
    catalog: [
        'all            all    查看配置数量',
        'unit          u      查询角色配置',
        'monster       mon    查询怪物配置',
        'item          itm    查询道具配置',
        'reward        rwd    查询奖励配置',
        'equip         eq     查询装备配置',
        'preset        pre    查询确定属性装备预设',
        'accessory     acc    查询饰品配置',
        'suit          set    查询套装配置',
        'dungeon       dgn    查询副本配置',
        'formation     frm    查询阵容规则',
        'shop          shp    查询商店商品',
        'draw          drw    查询抽卡池',
        'draw-entry    dre    查询卡池角色条目',
        'gift          gft    查询礼包配置',
        'recharge      rcg    查询充值商品配置',
        'compose       cmp    查询合成规则',
        'tower         twr    查询爬塔配置',
        'skill         skl    查询技能配置',
        'buff          buf    查询 Buff 配置'
    ],
    mod: ['list           ls     列出已经加载的 Mod'],
    gm: ['execute        exe    执行 GM 命令, 使用 gm exe h 查看帮助'],
    script: ['run            run    执行脚本: run <文件路径>'],
    shell: ['shell          cli    进入交互模式, 输入 q 退出']
}
const catalog: Record<string, TemplateType> = {
    unit: templateTypes.UnitTemplate,
    monster: templateTypes.MonsterTemplate,
    item: templateTypes.ItemTemplate,
    reward: templateTypes.RewardTemplate,
    equip: templateTypes.EquipTemplate,
    preset: templateTypes.EquipPresetTemplate,
    accessory: templateTypes.AccessoryTemplate,
    suit: templateTypes.SuitTemplate,
    dungeon: templateTypes.DungeonTemplate,
    'enemy-group': templateTypes.EnemyGroupTemplate,
    formation: templateTypes.FormationTemplate,
    shop: templateTypes.ProductTemplate,
    draw: templateTypes.DrawPoolTemplate,
    'draw-entry': templateTypes.DrawEntryTemplate,
    gift: templateTypes.GiftPackTemplate,
    recharge: templateTypes.RechargeTemplate,
    compose: templateTypes.ComposeTemplate,
    tower: templateTypes.TowerTemplate,
    skill: templateTypes.SkillTemplate,
    buff: templateTypes.BuffTemplate
}
const summary: Record<string, TemplateType> = {
    Units: templateTypes.UnitTemplate,
    Monsters: templateTypes.MonsterTemplate,
    Items: templateTypes.ItemTemplate,
    Rewards: templateTypes.RewardTemplate,
    Equips: templateTypes.EquipTemplate,
    EquipPresets: templateTypes.EquipPresetTemplate,
    Accessories: templateTypes.AccessoryTemplate,
    Suits: templateTypes.SuitTemplate,
    Dungeons: templateTypes.DungeonTemplate,
    ShopProducts: templateTypes.ProductTemplate,
    DrawPools: templateTypes.DrawPoolTemplate,
    GiftPacks: templateTypes.GiftPackTemplate,
    Recharges: templateTypes.RechargeTemplate,
    ComposeRules: templateTypes.ComposeTemplate,
    TowerLevels: templateTypes.TowerTemplate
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
 * 查询指定命令的动作参数和简写.
 */
export function commandHelp(group: string) {
    const command = lookup(aliases, group) ?? group
    const lines = lookup(help, command)
    if (!lines) throw Error('未知命令 ' + group)
    return [command, ...lines].join('\n')
}

/**
 * 只读取所选配置. Mod 模式使用已校验并完成 ID 分配的同一份快照.
 */
export function catalogCommand(action: string, tables?: Tables) {
    function rows(type: TemplateType) {
        const name = templateName(type)
        if (tables) return tables[name]
        const file = join(PathUtils.vanillaModPath(), 'tables', name + '.json')
        return loadTemplate(type, JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')))
    }
    if (action === 'all')
        return JSON.stringify(
            Object.fromEntries(Object.entries(summary).map(([key, type]) => [key, rows(type).length])),
            null,
            2
        )
    const type = lookup(catalog, action)
    if (type)
        return JSON.stringify(
            [...rows(type)].sort((a, b) => a.Id - b.Id),
            null,
            2
        )
}

/**
 * 命令组简写.
 */
export const aliases: Record<string, string> = {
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
        'auto           auto   一键布阵: auto <玩法类型> [队伍序号]',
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

function lookup<T>(map: Record<string, T>, key: string) {
    return Object.hasOwn(map, key) ? map[key] : undefined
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
 * 交互模式和命令行帮助.
 */
export const HELP = `小猫猫传奇 · 开局与图鉴
  --version          查看游戏版本
  help <命令>        查看参数和简写, 支持 -s 存档、-q 静默、-j JSON
  combat verify all  验证全部机制战斗用例
  report parse <文件> [readable|full]  解析战报
  save create Cli 42 新建存档，种子可省略
  save list          查看存档
  save load Cli      加载存档
  save show          查看进度
  save write / save delete <名称>  保存当前进度或删除指定槽位
  save import <文件> / save export <文件>  导入或导出单个 v4 JSON, 不覆盖已有数据
  gm list            查看本地 GM 指令, gm execute <命令>
  script run <文件>  按行执行命令, 全部成功后保存 (scr run)
  starter select 1001 选择开局角色并保存
  unit list          查看已拥有的角色
  unit show 1 / unit create 1001 [数量] / unit remove 1  查看, 创建或移除角色
  draw show / draw one / draw ten  可追加卡池 ID 和特殊券 ID, --allow-diamond 允许替代消耗
  promote level 1 10 / promote stage 1 / promote quality 1  升级, 进阶, 升星
  promote constellation 1 / promote convert 1 2  升命座或转换重复角色
  promote compose 10001 1,2,3,4  消耗指定角色实例合成
  formation show 1 / formation units 1 / formation set 1 1 0:1,2:2  查询或设置阵容
  formation auto 100 1  按职业和战力重排主线第 1 队, 保留其他队伍
  gm execute duplicate 1 9  测试设置重复角色数量
  inventory list     查看背包
  inventory show 10006 / inventory use 10006 1 / inventory consume 10006 1  查询, 使用或消耗道具
  inventory add 10004 2  测试发放道具
  equip list / accessory list  查看装备或饰品实例
  equip create 10001 / equip preset 10001 / accessory create 10001  创建实例, 可追加数量
  equip wear 1 2 / accessory wear 1 3  指定角色和物品实例
  equip takeoff 1 1 / accessory takeoff 1 3  按槽位卸装备, 按实例卸饰品
  equip enhance 2    强化一级
  equip remove 2 / accessory remove 3  删除未穿戴实例
  tower show / tower generate / tower preview 10001 / tower run 10001 [种子]  主线塔
  dungeon run 10001 [种子] / dungeon sweep 10001 [次数]  挑战或扫荡
  dungeon progress 1 / dungeon preview 10001  查看玩法进度或固定副本敌阵
  catalog dungeon    列出资源副本和主线路线
  catalog gift / catalog recharge  查看礼包和模拟充值商品
  recharge buy 10002 / gift buy 10001  本地模拟充值或花费钻石购买礼包
  player show / orders  查看开局进度或购买记录
  shop show / shop buy 1 / shop refresh  查看商店, 购买槽位或刷新
  daily show / daily sign / daily next  查看签到, 领取或进入下一游戏日
  reward preview 10101 / reward receive 10101  预览或直接发放奖励
  mod list           查看已加载的 Mod (-m <目录或 ZIP>)
  mod order <ID...>  保存下次启动的顺序 (-m <Mod 根目录>)
  mod lookup ItemTemplate amber:medal  查询内容编号
  starter list       查看开局候选
  catalog list       列出全部单位模板
  combat team 1 1    使用玩法 1 第 1 队试战, 可加 full 或 --json
  combat saved 1     使用当前角色实例配装单挑, 可加 full 或 --json
  combat run duel    可选 duel (1v1), pair (2v2), melee, ranged, marks, ult, storm, clash, ambush, revive, vow, power2, formation2, armory, thorns, aegis, parade 或 healing (3v3), choir, chain, balance, seeds, debug 或 army (5v5) 或 JSON 文件, 可加 full 或 --json
  catalog show 1001  查看单位属性和技能
  0                  返回大厅`

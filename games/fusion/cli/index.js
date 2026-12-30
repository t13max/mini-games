import config from '../config/language.json' with { type: 'json' }
import { readFileSync } from 'node:fs'
import {
  formatProbability,
  perfect,
  names,
  materials,
  mutagens,
  item,
  pools,
  valid,
  distribution,
  draw,
  fmt,
  sell,
  recipes,
  SHOP,
  fresh,
  restore,
  collect,
  buy,
  sellItems,
  refreshMarket,
  combine,
  tradeIn,
  recyclable,
  CATALOG,
  createGodGame,
  restoreGodGame,
  grantItems,
  canEquipGold,
  inventory,
  previewGod,
  fuseGod,
  productCount,
} from '../core/index.js'

/**
 * 创建会话独立的语言设置. 保留游戏内中文专名和编号.
 */
function createLanguage(language = config.defaultLanguage) {
  let current = language
  function translate(text) {
    return current === 'en' && Object.hasOwn(config.english, text) ? config.english[text] : text
  }
  function change(input) {
    const key = input?.toLowerCase()
    if (!Object.hasOwn(config.languages, key)) throw Error('lang en / lang zh')
    current = config.languages[key]
    return current
  }
  function message(error) {
    if (!(error instanceof Error)) throw error
    const text = error.message
    if (current === 'zh') return text
    for (const [zh, en] of Object.entries(config.english))
      if (text.startsWith(zh)) return en + text.slice(zh.length).replace(/ 查看$| 的整数$/, '')
    return text
  }
  return { translate, change, message }
}

const describe = (x, t) =>
  [
    x.n,
    x.mat ? t('材料') : x.a + '/' + x.b,
    x.t.filter(Boolean).join(' · ') || t('白板'),
    x.used ? t('已融合') : '',
  ].join(' ')
const example = [['远归之蝶', 5, 5, '电表倒转2'], ['活性凝胶', 5, 4, '', '神枪手'], ['狼']]
function predict(recipe, times, t) {
  if (!Array.isArray(recipe) || recipe.length < 2 || recipe.length > 5)
    throw Error(t('配方需要两个主体，最多三件材料'))
  const set = recipe.map(([n, a, b, ...t], i) => {
    if (i >= 2 && (materials[n] || mutagens.includes(n))) return item(n)
    if (
      !names.includes(n) ||
      ![a, b].every((v) => Number.isInteger(v) && v >= 1 && v <= 5) ||
      t.length > 4 ||
      t.some((v, j) => v && !pools(n)[j].includes(v))
    )
      throw Error(t('无效主体或词条：') + n)
    return item(n, a, b, ...t)
  })
  if (valid(set)) throw Error(valid(set))
  const rows = distribution(set)
  const stats = new Map()
  if (times !== undefined) {
    if (!Number.isSafeInteger(times) || times < 1 || times > 1e6)
      throw Error(t('模拟次数应在 1 到 1000000 之间'))
    for (let i = 0; i < times; i++) {
      const x = draw(rows)
      stats.set(x, (stats.get(x) || 0) + 1)
    }
  }
  for (const { x, p } of rows)
    console.log(formatProbability(p), describe(x, t), times ? (stats.get(x) || 0) + t(' 次') : '')
}
/**
 * 启动命令行游戏或执行独立模拟命令.
 */
export default async function run({ ask, load, save, args }) {
  const [command, ...params] = args
  const { translate: t, change, message } = createLanguage()
  const languageIndex = params.indexOf('--lang')
  const language = languageIndex < 0 ? undefined : change(params.splice(languageIndex, 2)[1])
  if (command === 'god') {
    return await runGodAsync({ ask, load, save, language })
  }
  if (command === 'list') return console.log(names.join('、'))
  if (command === 'builds') {
    const selected = params.length ? params : names
    for (const n of selected) {
      if (!names.includes(n)) throw Error(t('未知品种 ') + n)
      for (const o of recipes(n)) console.log(n, o.style, o.t.filter(Boolean).join(' · '))
    }
    return
  }
  if (['predict', 'simulate'].includes(command)) {
    const flag = (k) => (params.includes(k) ? params[params.indexOf(k) + 1] : null)
    const path = flag('--recipe')
    return predict(
      path ? JSON.parse(readFileSync(path, 'utf8')) : example,
      command === 'simulate' ? Number(flag('--count') ?? 1000) : undefined,
      t,
    )
  }
  if (command && command !== 'play')
    throw Error(t('支持 play / god / list / builds / predict / simulate'))
  const stored = load()
  let g = stored ? restore(stored) : fresh()
  if (!language && g.language) change(g.language)
  if (!stored) save(g)
  const show = (list, price = sell) =>
    list.forEach((x) => console.log('#' + x.id, describe(x, t), fmt(price(x)) + t(' 电池')))
  const byId = (list, id) => {
    const x = list.find((x) => x.id === Number(id))
    if (!x) throw Error(t('未找到该编号'))
    return x
  }
  while (true) {
    console.log(t('\n异常物融合所　电池 ') + fmt(g.cash) + t('　背包 ') + g.bag.length)
    console.log(
      t(
        '1 背包   2 捕捉   3 融合   4 商店   5 出售   6 订单   7 概率预测   8 图鉴   9 重玩   0 返回',
      ),
    )
    console.log('lang en/zh')
    const action = await ask(t('选择'))
    try {
      if (/^(lang|语言)\s/i.test(action)) {
        g.language = change(action.split(/\s+/)[1])
        save(g)
        continue
      }
      if (action === '0') return
      if (action === '1') {
        show(g.bag)
        continue
      }
      if (action === '2') console.log(t('已捕捉'), describe(collect(g), t))
      else if (action === '3') {
        show(g.bag)
        const ids = await ask(t('两个主体编号，后接可选消耗材料编号，空格分隔，回车取消'))
        if (!ids) continue
        console.log(
          t('融合成功'),
          describe(
            combine(
              g,
              ids.split(/\s+/).map((id) => byId(g.bag, id)),
            ),
            t,
          ),
        )
      } else if (action === '4') {
        show(g.shop, (x) => x.price)
        const id = await ask(t('输入编号购买，r 刷新 ') + fmt(SHOP.refresh) + t('，回车取消'))
        if (!id) continue
        if (id === 'r') refreshMarket(g)
        else buy(g, byId(g.shop, id))
      } else if (action === '5') {
        show(g.bag)
        const id = await ask(t('输入编号出售，r 批量回收杂词条，回车取消'))
        if (!id) continue
        const xs = id === 'r' ? recyclable(g) : [byId(g.bag, id)]
        if (id === 'r') {
          show(xs)
          if ((await ask(t('确认回收以上 ') + xs.length + t(' 只？输入 y'))) !== 'y') continue
        }
        console.log(t('收入'), fmt(sellItems(g, xs)))
      } else if (action === '6') {
        g.orders.forEach((o, i) =>
          console.log(
            i + 1,
            o.n,
            '5/5',
            o.t.filter(Boolean).join(' · '),
            fmt(o.reward),
            o.done ? t('已完成') : g.tracked === i ? t('跟踪中') : '',
          ),
        )
        const input = await ask(
          t('订单号跟踪，订单号 空格 物品编号交付，r 换单 ') + fmt(SHOP.orderFee) + t('，回车取消'),
        )
        if (!input) continue
        if (input === 'r') refreshMarket(g, true)
        else {
          const [n, id] = input.split(/\s+/),
            i = Number(n) - 1
          if (!g.orders[i] || g.orders[i].done) throw Error(t('无效订单'))
          if (id) tradeIn(g, i, byId(g.bag, id))
          else g.tracked = g.tracked === i ? null : i
        }
      } else if (action === '7') {
        console.log(t('上帝模式 · 输入 JSON 配方，直接回车使用示例'), JSON.stringify(example))
        const input = await ask(t('配方'))
        predict(input ? JSON.parse(input) : example, undefined, t)
        continue
      } else if (action === '8') {
        const n = await ask(t('异常物名称，回车查看全部'))
        await run({ args: n ? ['builds', n] : ['builds'] })
        continue
      } else if (action === '9') {
        if ((await ask(t('输入 RESET 清除本地进度并重玩'))) !== 'RESET') continue
        g = fresh()
      } else continue
    } catch (error) {
      if (!(error instanceof Error)) throw error
      console.log(message(error))
      continue
    }
    save(g)
  }
}

const ALIASES = new Map()
for (const [key, [short, chinese]] of Object.entries(config.commands))
  for (const alias of [key, short, chinese]) ALIASES.set(alias.toLowerCase(), key)

function help(t) {
  console.log(t('可混用中文, 拼音首字母和图鉴编号. 数量默认1. 空行重复上条成功命令, 重置除外.'))
  for (const [key, [short, chinese, usage]] of Object.entries(config.commands))
    console.log([...new Set([short, key, chinese])].join('/'), t(usage))
  console.log(
    t('例') + ': b hl 10 | z 10 | g hl | g hl sqs 2 | m l 2 | i hl 1 | i 55 | p 1 2 | f 1 2',
  )
}

function describeGodItem(x, t) {
  return [
    '#' + x.id,
    x.n,
    x.mat ? t('材料') : x.a + '/' + x.b,
    x.t.filter(Boolean).join(' + ') || t('白板'),
    x.mat ? '' : t(x.used ? '0次' : '1次'),
  ]
    .join(' ')
    .trim()
}

const INITIALS = new Map()
for (const [letter, characters] of Object.entries(config.initials))
  for (const character of characters) INITIALS.set(character, letter)

function initials(name) {
  return [...name]
    .map((c) => INITIALS.get(c) ?? c)
    .join('')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase()
}

function catalogEntries(kind, species) {
  return CATALOG[kind]
    .map((name, index) => ({ name, id: index + 1, code: initials(name) }))
    .filter((entry) => !species || canEquipGold(species, entry.name))
}

function printEntries(entries, kind) {
  for (const { id, name, code } of entries)
    console.log(id, name, code, kind === 'material' ? materials[name] || '' : '')
}

async function chooseAsync(kind, query, ask, t, species) {
  let entries = catalogEntries(kind, species)
  const title = { blank: '请选择种类', gold: '请选择金词条', material: '请选择材料' }[kind]
  while (true) {
    if (query) {
      const token = query.toLowerCase()
      // 优先完整简写, 让 l 直接选狼, 不与落地灯等前缀混淆.
      const exact = entries.filter(
        (x) => String(x.id) === token || x.name === token || x.code === token,
      )
      const matches = exact.length
        ? exact
        : entries.filter(
            (x) => !/^\d+$/.test(token) && (x.name.includes(token) || x.code.startsWith(token)),
          )
      if (matches.length === 1) return matches[0].name
      if (!matches.length) throw Error(t('没有匹配项') + ' ' + query)
      entries = matches
    }
    console.log(t(title), species || '')
    printEntries(entries, kind)
    query = (await ask(t('按编号, 名称或拼音首字母选择, 回车取消'))).trim()
    if (!query) return
  }
}

function checkArgs(key, args, min, max = min) {
  if (args.length < min || args.length > max) throw Error('用法 ' + key)
}

async function purchaseAsync(game, key, args, t, ask) {
  const params = [...args]
  const order = {}
  if (key === 'blank') {
    checkArgs(key, args, 0, 2)
    if (args.length === 2 || (args.length && !/^\d+$/.test(args[0]))) {
      order.name = await chooseAsync('blank', params.shift(), ask, t)
      if (!order.name) return false
    }
  } else if (key === 'junk') checkArgs(key, args, 0, 1)
  else if (key === 'gold') {
    checkArgs(key, args, 0, 3)
    order.name = await chooseAsync('blank', params.shift(), ask, t)
    if (!order.name) return false
    order.trait = await chooseAsync('gold', params.shift(), ask, t, order.name)
    if (!order.trait) return false
  } else {
    checkArgs(key, args, 0, 2)
    order.name = await chooseAsync('material', params.shift(), ask, t)
    if (!order.name) return false
  }
  if (params.length) {
    if (!/^\d+$/.test(params[0])) throw Error('数量必须为正整数')
    order.amount = Number(params[0])
  }
  const items = grantItems(game, key, order)
  console.log(
    t('已领取'),
    items.length === 1
      ? describeGodItem(items[0], t)
      : [
          order.name || t(config.commands[key][1]),
          order.trait || '',
          t('共'),
          items.length,
          t('件'),
          '#' + items[0].id + '-#' + items.at(-1).id,
        ].join(' '),
  )
  return true
}

async function showCatalogAsync(key, args, ask, t) {
  checkArgs(key, args, 0, key === 'golds' ? 1 : 0)
  const name = args.length ? await chooseAsync('blank', args[0], ask, t) : undefined
  if (args.length && !name) return
  const kind = key === 'list' ? 'blank' : key === 'golds' ? 'gold' : 'material'
  printEntries(catalogEntries(kind, name), kind)
}

function searchInventory(game, args) {
  let items = game.bag
  for (const arg of args) {
    const token = arg.toLowerCase()
    const filter = ALIASES.get(token) || token
    if (['blank', 'junk', 'gold', 'material', '1', '0'].includes(filter))
      items = inventory({ bag: items }, filter)
    else if (token === '55') items = items.filter(perfect)
    else
      items = items.filter((x) =>
        [x.n, ...x.t].some(
          (name) =>
            name &&
            (name.includes(token) ||
              initials(name) === token ||
              initials(name).replace(/\d+$/, '') === token),
        ),
      )
  }
  return items
}

function selectItems(game, args) {
  return args.map((id) => {
    const x = /^\d+$/.test(id) && game.bag.find((entry) => entry.id === Number(id))
    if (!x) throw Error('背包没有编号 ' + id)
    return x
  })
}

function ruleStatus(game, t) {
  return t('66.7%模拟保底') + ' ' + t(game.shouldGuarantee ? '开' : '关')
}

/**
 * 运行独立存档的上帝模式. 仅在成功改变状态后保存.
 */
async function runGodAsync({ ask, load, save, language }) {
  const stored = load()
  let game = stored === null ? createGodGame() : restoreGodGame(stored)
  const { translate: t, change, message } = createLanguage(language ?? game.language)
  let previous = ''
  console.log(t('融合 | 上帝模式'))
  while (true) {
    const line = (await ask('')).trim() || previous
    if (!line) continue
    const [command, ...args] = line.split(/\s+/)
    const key = ALIASES.get(command.toLowerCase())
    let hasChanged = false
    try {
      if (['blank', 'junk', 'gold', 'material'].includes(key)) {
        hasChanged = await purchaseAsync(game, key, args, t, ask)
        if (!hasChanged) continue
      } else if (['list', 'golds', 'materials'].includes(key))
        await showCatalogAsync(key, args, ask, t)
      else if (key === 'inventory') {
        const items = searchInventory(game, args)
        for (const x of items) console.log(describeGodItem(x, t))
        console.log(t('共'), items.length, t('件'))
      } else if (key === 'preview' || key === 'fuse') {
        checkArgs(key, args, 2, 5)
        const set = selectItems(game, args)
        const odds = previewGod(game, set)
        set.forEach((x, i) => console.log(t(i < 2 ? '主体' : '辅料'), describeGodItem(x, t)))
        for (const [label, p] of odds) console.log(t(label), formatProbability(p, 2))
        if (key === 'fuse') {
          previous = ''
          const answer = (await ask(t('确认融合? [Y/n]'))).trim().toLowerCase()
          if (!['', 'y', 'yes', '是'].includes(answer)) {
            console.log(t('已取消'))
            continue
          }
          console.log(t('融合产物'), describeGodItem(fuseGod(game, set), t))
          hasChanged = true
        }
      } else if (key === 'language') {
        checkArgs(key, args, 1)
        game.language = change(args[0])
        hasChanged = true
        console.log(t('融合 | 上帝模式'))
      } else if (key === 'rule') {
        checkArgs(key, args, 0, 1)
        if (args.length) {
          const mode = args[0].toLowerCase()
          if (!['on', 'off', '开', '关'].includes(mode)) throw Error('r on / r off')
          game.shouldGuarantee = ['on', '开'].includes(mode)
          hasChanged = true
        }
        console.log(ruleStatus(game, t))
      } else {
        if (!key) throw Error('未知命令, 输入 h 查看帮助')
        checkArgs(key, args, 0)
        if (key === 'quit') return
        if (key === 'help') help(t)
        if (key === 'stats') {
          const s = game.stats
          console.log(t('背包'), game.bag.length, '|', ruleStatus(game, t))
          console.log(
            t('融合'),
            s.fusions,
            t('| 主体次数: 白板'),
            s.blanks,
            t('55杂'),
            s.junk,
            t('| 消耗辅料'),
            s.extras,
            t('| 55成品累计'),
            s.products,
            t('现存'),
            productCount(game),
          )
        }
        if (key === 'reset') {
          previous = ''
          if ((await ask(t('仅重置上帝模式, 输入 RESET 确认'))) !== 'RESET') continue
          game = { ...createGodGame(), language: game.language }
          hasChanged = true
          console.log(t('上帝模式已重置'))
        }
      }
    } catch (error) {
      if (!(error instanceof Error)) throw error
      console.log(message(error))
      continue
    }
    if (hasChanged) save(game)
    previous = key === 'reset' ? '' : line
  }
}

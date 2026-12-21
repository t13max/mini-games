import { readFileSync } from 'node:fs'
import {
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
} from '../core/index.js'

const describe = (x) =>
  [
    x.n,
    x.mat ? '材料' : x.a + '/' + x.b,
    x.t.filter(Boolean).join(' · ') || '白板',
    x.used ? '已融合' : '',
  ].join(' ')
const example = [
  ['远归之蝶', 5, 5, '电表倒转2'],
  ['活性凝胶', 5, 4, '', '神枪手'],
  ['狼'],
]
function predict(recipe, times) {
  if (!Array.isArray(recipe) || recipe.length < 2 || recipe.length > 5)
    throw Error('配方需要两个主体，最多三件材料')
  const set = recipe.map(([n, a, b, ...t], i) => {
    if (i >= 2 && (materials[n] || mutagens.includes(n))) return item(n)
    if (
      !names.includes(n) ||
      ![a, b].every((v) => Number.isInteger(v) && v >= 1 && v <= 5) ||
      t.length > 4 ||
      t.some((v, j) => v && !pools(n)[j].includes(v))
    )
      throw Error('无效主体或词条：' + n)
    return item(n, a, b, ...t)
  })
  if (valid(set)) throw Error(valid(set))
  const rows = distribution(set)
  const stats = new Map()
  if (times !== undefined) {
    if (!Number.isSafeInteger(times) || times < 1 || times > 1e6)
      throw Error('模拟次数应在 1 到 1000000 之间')
    for (let i = 0; i < times; i++) {
      const x = draw(rows)
      stats.set(x, (stats.get(x) || 0) + 1)
    }
  }
  for (const { x, p } of rows)
    console.log(
      (100 * p).toFixed(4) + '%',
      describe(x),
      times ? (stats.get(x) || 0) + ' 次' : '',
    )
}
export default async function run({ ask, load, save, args }) {
  const [command, ...params] = args
  if (command === 'list') return console.log(names.join('、'))
  if (command === 'builds') {
    const selected = params.length ? params : names
    for (const n of selected) {
      if (!names.includes(n)) throw Error('未知品种 ' + n)
      for (const o of recipes(n))
        console.log(n, o.style, o.t.filter(Boolean).join(' · '))
    }
    return
  }
  if (['predict', 'simulate'].includes(command)) {
    const flag = (k) =>
      params.includes(k) ? params[params.indexOf(k) + 1] : null
    const path = flag('--recipe')
    return predict(
      path ? JSON.parse(readFileSync(path, 'utf8')) : example,
      command === 'simulate' ? Number(flag('--count') ?? 1000) : undefined,
    )
  }
  if (command && command !== 'play')
    throw Error('支持 play / list / builds / predict / simulate')
  const stored = load()
  let g = stored ? restore(stored) : fresh()
  if (!stored) save(g)
  const show = (list, price = sell) =>
    list.forEach((x) =>
      console.log('#' + x.id, describe(x), fmt(price(x)) + ' 电池'),
    )
  const byId = (list, id) => {
    const x = list.find((x) => x.id === Number(id))
    if (!x) throw Error('未找到该编号')
    return x
  }
  while (true) {
    console.log(
      '\n异常物融合所　电池 ' + fmt(g.cash) + '　背包 ' + g.bag.length,
    )
    console.log(
      '1 背包   2 捕捉   3 融合   4 商店   5 出售   6 订单   7 概率预测   8 图鉴   9 重玩   0 返回',
    )
    const action = await ask('选择')
    try {
      if (action === '0') return
      if (action === '1') {
        show(g.bag)
        continue
      }
      if (action === '2') console.log('已捕捉', describe(collect(g)))
      else if (action === '3') {
        show(g.bag)
        const ids = await ask(
          '两个主体编号，后接可选消耗材料编号，空格分隔，回车取消',
        )
        if (!ids) continue
        console.log(
          '融合成功',
          describe(
            combine(
              g,
              ids.split(/\s+/).map((id) => byId(g.bag, id)),
            ),
          ),
        )
      } else if (action === '4') {
        show(g.shop, (x) => x.price)
        const id = await ask(
          '输入编号购买，r 刷新 ' + fmt(SHOP.refresh) + '，回车取消',
        )
        if (!id) continue
        if (id === 'r') refreshMarket(g)
        else buy(g, byId(g.shop, id))
      } else if (action === '5') {
        show(g.bag)
        const id = await ask('输入编号出售，r 批量回收杂词条，回车取消')
        if (!id) continue
        const xs = id === 'r' ? recyclable(g) : [byId(g.bag, id)]
        if (id === 'r') {
          show(xs)
          if ((await ask('确认回收以上 ' + xs.length + ' 只？输入 y')) !== 'y')
            continue
        }
        console.log('收入', fmt(sellItems(g, xs)))
      } else if (action === '6') {
        g.orders.forEach((o, i) =>
          console.log(
            i + 1,
            o.n,
            '5/5',
            o.t.filter(Boolean).join(' · '),
            fmt(o.reward),
            o.done ? '已完成' : g.tracked === i ? '跟踪中' : '',
          ),
        )
        const input = await ask(
          '订单号跟踪，订单号 空格 物品编号交付，r 换单 ' +
            fmt(SHOP.orderFee) +
            '，回车取消',
        )
        if (!input) continue
        if (input === 'r') refreshMarket(g, true)
        else {
          const [n, id] = input.split(/\s+/),
            i = Number(n) - 1
          if (!g.orders[i] || g.orders[i].done) throw Error('无效订单')
          if (id) tradeIn(g, i, byId(g.bag, id))
          else g.tracked = g.tracked === i ? null : i
        }
      } else if (action === '7') {
        console.log(
          '上帝模式 · 输入 JSON 配方，直接回车使用示例',
          JSON.stringify(example),
        )
        const input = await ask('配方')
        predict(input ? JSON.parse(input) : example)
        continue
      } else if (action === '8') {
        const n = await ask('异常物名称，回车查看全部')
        await run({ args: n ? ['builds', n] : ['builds'] })
        continue
      } else if (action === '9') {
        if ((await ask('输入 RESET 清除本地进度并重玩')) !== 'RESET') continue
        g = fresh()
      } else continue
    } catch (error) {
      if (!(error instanceof Error)) throw error
      console.log(error.message)
      continue
    }
    save(g)
  }
}

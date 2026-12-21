import config from '../config/game.json' with { type: 'json' }
const { DATA, mutagens, RULES, WILD, SHOP, builds } = config
const mutation = (n) => n.split('诱变剂-')[0]
const targetName = (n) => n.split('诱变剂-')[1]
const animals = Object.keys(DATA.materials).slice(-12)
const furniture = Object.keys(DATA.materials).filter(
  (n) => !animals.includes(n),
)
function captureWild() {
  const rank = () => draw(WILD.ratings.map((p, i) => ({ p, x: i + 1 })))
  const x = item(pick(names), rank(), rank()),
    roll = Math.random()
  if (roll >= WILD.blank) {
    const slot = pick([0, 1]),
      rich = roll < WILD.blank + WILD.gold
    x.t[slot] = pick(pools(x.n)[slot].filter((t) => gold(t, slot) === rich))
  }
  return x
}
const { names, groups, materials } = DATA,
  supply = Object.keys(materials)
const skins = (n) => [
  ...(RULES.skins[n] || []),
  ...(RULES.variants[n] ? [RULES.variants[n][1]] : []),
]
const role = (n) => RULES.roleEnd.findIndex((end) => names.indexOf(n) < end) + 1
const exclusive = { 异维大猫: '月亮钻石', 胡桃夹子: '白银绅士' }
const pools = (n) => [
  groups[0],
  groups[role(n)].concat(exclusive[n] || []),
  [...new Set(Object.values(materials))],
  skins(n),
]
const gold = (t, i) => !!t && (i === 3 || RULES.gold.includes(t))
const count = (x) => x.t.filter(gold).length
const perfect = (x) => x.a === RULES.cap && x.b === RULES.cap
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)]
function item(n, a, b, ...t) {
  if (mutagens.includes(n))
    return { n, mat: true, mut: true, t: ['', '', '', mutation(n)] }
  return materials[n]
    ? { n, mat: true, t: ['', '', materials[n], ''] }
    : { n, a, b, t: Array.from({ length: 4 }, (_, i) => t[i] || '') }
}
function baseValue(x) {
  if (x.mut) return SHOP.mutagen
  if (animals.includes(x.n)) return SHOP.animal
  if (x.mat) return SHOP.material
  if (!x.t.some(Boolean))
    return perfect(x)
      ? SHOP.perfectBlank
      : SHOP.blank * ([x.a, x.b].includes(5) ? SHOP.singleFive : 1)
  return perfect(x)
    ? SHOP.perfect[count(x)]
    : count(x)
      ? SHOP.normal[count(x)]
      : SHOP.junk
}
function special(x) {
  return !x.mat && mutagens.includes(x.t[3] + '诱变剂-' + x.n)
}
function value(x) {
  const premium = special(x) && perfect(x) && count(x) >= 3 ? SHOP.special : 1
  return baseValue(x) * (SHOP.demand[x.n] || 1) * premium
}
function price(x) {
  return Math.max(
    1,
    Math.round(value(x) * (1 + SHOP.spread * (Math.random() * 2 - 1))),
  )
}
const sell = (x) =>
  Math.max(
    SHOP.minResale,
    Math.round(x.price * SHOP.resale * (x.used ? SHOP.spent : 1)),
  )
function stock(game, order) {
  const wanted = order && order.t[3] + '诱变剂-' + order.n
  const agent = mutagens.includes(wanted) ? wanted : pick(mutagens),
    list = []
  for (let i = 0; i < SHOP.specimens; i++) {
    const n =
        i === 0 ? targetName(agent) : i === 1 && order ? order.n : pick(names),
      max = Math.random() < SHOP.perfectRate,
      rank = () => (max ? RULES.cap : 1 + Math.floor(Math.random() * RULES.cap))
    const x = item(n, rank(), rank()),
      pool = pools(n)
    if (i > 1 && Math.random() > SHOP.blankRate) {
      const first = pick([0, 1, 2])
      pool.forEach((ts, j) => {
        if (!ts.length || (j !== first && Math.random() > SHOP.extraRate))
          return
        const rich = Math.random() < SHOP.goldRate,
          filtered = ts.filter((t) => gold(t, j) === rich)
        x.t[j] = pick(filtered.length ? filtered : ts)
      })
    }
    list.push(x)
  }
  if (order) {
    const [common, job, bonus, skin] = order.t
    // 货架提供拆分的素材，不能直接购买整套毕业成品。
    list.push(item(order.n, 2, 3, common), item(order.n, 3, 2, '', job))
    if (bonus) list.push(item(supply.find((n) => materials[n] === bonus)))
    if (skin && !mutagens.includes(wanted))
      list.push(item(order.n, 2, 2, '', '', '', skin))
  }
  list.push(
    item(agent),
    item(pick(mutagens)),
    item(pick(animals)),
    item(pick(animals)),
  )
  for (let i = 0; i < SHOP.supplies; i++) list.push(item(pick(furniture)))
  return list.map((x) => register(game, x))
}
// 概率区：各分布均为 [结果, 概率] 列表，合并边界截断后的相同评级。
function rating(values, weights) {
  const out = new Map()
  values.forEach((v, i) => {
    const k = Math.min(RULES.cap, Math.max(1, v))
    out.set(k, (out.get(k) || 0) + weights[i])
  })
  return [...out]
}
function traits(n, slot, all, extras) {
  if (slot === 3) {
    const reagent = extras.find((x) => x.mut && targetName(x.n) === n)
    if (reagent) return [[mutation(reagent.n), 1]]
  }
  const votes = new Map()
  const add = (t) => {
    if (t) votes.set(t, (votes.get(t) || 0) + 1)
  }
  for (const x of all) {
    if (
      slot === 1 &&
      (x.mat || role(n) !== role(x.n) || !pools(n)[1].includes(x.t[1]))
    )
      continue
    if (slot === 3 && (n !== x.n || special(x))) continue
    add(x.t[slot])
  }
  if (slot === 3) {
    const v = RULES.variants[n]
    for (const x of extras) if (v && x.n === v[0]) add(v[1])
  }
  if (!votes.size) return [['', 1]]
  const total = [...votes.values()].reduce((a, b) => a + b)
  if (votes.size > 1) return [...votes].map(([t, c]) => [t, c / total])
  const clean = extras.filter((x) => !x.mat && !x.t.some(Boolean)).length
  const p = Math.min(1, total * RULES.base + clean * RULES.cleanBonus)
  return [
    [votes.keys().next().value, p],
    ['', 1 - p],
  ].filter((x) => x[1] > 0)
}
function distribution([a, b, ...rest]) {
  const extras = rest.filter(Boolean),
    all = [a, b, ...extras]
  const matches = (n) => extras.filter((x) => x.n === n).length
  const p = 0.5 + RULES.matchingBonus * (matches(a.n) - matches(b.n))
  const species =
    a.n === b.n
      ? [[a.n, 1]]
      : [
          [a.n, p],
          [b.n, 1 - p],
        ]
  const h = Math.max(a.a, b.a)
  const skill = rating([a.a, b.a, h + 1, h - 1, h - 2], RULES.skill)
  const activity = rating([a.b, b.b, a.b + 1, b.b + 1], RULES.activity)
  const results = []
  function expand(n, axes, values, prob) {
    if (!axes.length) {
      results.push({ x: item(n, ...values), p: prob })
      return
    }
    const [axis, ...tail] = axes
    for (const [v, w] of axis) expand(n, tail, [...values, v], prob * w)
  }
  for (const [n, w] of species)
    expand(
      n,
      [skill, activity, ...[0, 1, 2, 3].map((j) => traits(n, j, all, extras))],
      [],
      w,
    )
  return results.sort((a, b) => b.p - a.p)
}
function draw(results) {
  let r = Math.random()
  for (const row of results) if ((r -= row.p) < 0) return row.x
  return results.at(-1).x
}
function fmt(v) {
  return v >= 1e6
    ? +(v / 1e6).toFixed(3) + 'M'
    : v >= 1e3
      ? +(v / 1e3).toFixed(2) + 'K'
      : String(v)
}
const profiles = Object.fromEntries(
  builds.flatMap(([style, who, ts]) =>
    who.split(' ').map((n) => [n, { style, t: ts.split(' ') }]),
  ),
)
function recipes(n) {
  const { style, t } = profiles[n]
  const options = [{ n, style, t: [...t, ''] }]
  for (const agent of mutagens.filter((a) => targetName(a) === n)) {
    const skin = mutation(agent)
    options.push(
      { n, style, t: [t[0], t[1], '', skin] },
      { n, style, t: [...t, skin] },
    )
  }
  for (const skin of RULES.skins[n] || [])
    options.push({ n, style, t: [...t, skin] })
  return options
}
function orders() {
  const catalog = names.flatMap(recipes),
    batch = []
  // 每批覆盖三类主体，并保留四金与事件诱变剂订单。
  for (const match of [
    (o) => role(o.n) === 1 && !o.t[3],
    (o) => role(o.n) === 3 && !o.t[3],
    (o) => role(o.n) === 2 && !o.t[3],
    (o) => count(o) === 4,
    (o) => ['月之预兆', '逆轨星临'].includes(o.t[3]),
  ]) {
    const o = pick(
      catalog.filter((x) => match(x) && !batch.some((y) => y.n === x.n)),
    )
    const base = value(item(o.n, 5, 5, ...o.t))
    batch.push({
      ...o,
      reward: Math.round(
        base * SHOP.orderPremium * (1 + SHOP.spread * (Math.random() * 2 - 1)),
      ),
    })
  }
  return batch
}
function matches(x, o, slots = []) {
  return (
    !x.mat &&
    !slots.includes(x) &&
    x.n === o.n &&
    perfect(x) &&
    o.t.every((t, i) => x.t[i] === t)
  )
}
function valid(set) {
  const agents = set.slice(2).filter((x) => x?.mut)
  if (agents.length > 1) return '每次仅可使用一份诱变剂'
  if (
    agents.length &&
    !set.slice(0, 2).some((x) => x?.n === targetName(agents[0].n))
  )
    return '需要放入对应主体：' + targetName(agents[0].n)
  return ''
}

function register(game, x) {
  return { ...x, id: ++game.serial, price: price(x) }
}
function fresh() {
  const g = { serial: 0, cash: SHOP.start, orders: orders(), tracked: null }
  g.bag = SHOP.starter.map((args) => register(g, item(...args)))
  g.shop = stock(g)
  return g
}
function restore(g) {
  if (
    !g ||
    !Array.isArray(g.bag) ||
    !Array.isArray(g.shop) ||
    !Number.isSafeInteger(g.serial) ||
    !Number.isFinite(g.cash)
  )
    throw Error('存档格式无效')
  if (!g.orders?.every((o) => Array.isArray(o.t))) {
    g.orders = orders()
    g.tracked = null
  }
  return g
}
function buy(g, x) {
  if (!g.shop.includes(x) || g.cash < x.price)
    throw Error('无法购买，请检查余额及库存')
  g.cash -= x.price
  g.shop.splice(g.shop.indexOf(x), 1)
  g.bag.unshift(x)
}
function sellItems(g, items, slots = []) {
  const sold = new Set(items)
  if (items.some((x) => !g.bag.includes(x) || slots.includes(x)))
    throw Error('物品不可出售')
  const total = [...sold].reduce((s, x) => s + sell(x), 0)
  g.cash += total
  g.bag = g.bag.filter((x) => !sold.has(x))
  return total
}
function collect(g) {
  const x = register(g, captureWild())
  g.bag.unshift(x)
  return x
}
function recyclable(g, slots = []) {
  return g.bag.filter(
    (x) =>
      !x.mat &&
      !slots.includes(x) &&
      x.a < 5 &&
      x.b < 5 &&
      x.t.some(Boolean) &&
      !count(x),
  )
}
function tradeIn(g, i, x, slots = []) {
  const o = g.orders[i]
  if (!o || o.done || !g.bag.includes(x) || !matches(x, o, slots))
    throw Error('不符合交付条件')
  g.bag.splice(g.bag.indexOf(x), 1)
  g.cash += o.reward
  o.done = true
  if (g.tracked === i) g.tracked = null
}
function refreshMarket(g, replaceOrders = false) {
  const cost = replaceOrders ? SHOP.orderFee : SHOP.refresh
  if (g.cash < cost) throw Error('电池不足')
  if (replaceOrders) {
    g.orders = orders()
    g.tracked = null
  } else g.shop = stock(g, g.orders[g.tracked])
  g.cash -= cost
}
function combine(g, set) {
  const inputs = set.filter(Boolean),
    [a, b, ...rest] = set
  if (
    !a ||
    !b ||
    set.length > 5 ||
    a.mat ||
    b.mat ||
    a.used ||
    b.used ||
    inputs.some((x) => !g.bag.includes(x)) ||
    new Set(inputs).size !== inputs.length
  )
    throw Error('请使用两个可融合主体和至多三件不同的背包物品')
  if (valid(set)) throw Error(valid(set))
  const x = register(g, draw(distribution(set)))
  a.used = b.used = x.bred = true
  g.bag = g.bag.filter((y) => !rest.includes(y))
  g.bag.unshift(x)
  return x
}
export {
  names,
  groups,
  materials,
  mutagens,
  supply,
  animals,
  mutation,
  targetName,
  RULES,
  SHOP,
  role,
  skins,
  pools,
  gold,
  count,
  perfect,
  item,
  sell,
  fmt,
  valid,
  distribution,
  draw,
  recipes,
  matches,
  fresh,
  restore,
  buy,
  sellItems,
  collect,
  recyclable,
  tradeIn,
  refreshMarket,
  combine,
}

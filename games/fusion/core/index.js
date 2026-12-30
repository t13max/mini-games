import config from '../config/game.json' with { type: 'json' }
const { DATA, mutagens, RULES, WILD, SHOP, GOD, builds } = config
const mutation = (n) => n.split('诱变剂-')[0]
const targetName = (n) => n.split('诱变剂-')[1]
const animals = Object.keys(DATA.materials).slice(-12)
const furniture = Object.keys(DATA.materials).filter(
  (n) => !animals.includes(n),
)
/**
 * 按野外评级分布生成指定种类的白板.
 */
function randomBlank(name = pick(names)) {
  const rank = () => draw(WILD.ratings.map((p, i) => ({ p, x: i + 1 })))
  return item(name, rank(), rank())
}
function captureWild() {
  const x = randomBlank(),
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
// 种类和词条共用份数规则, 仅在恰好两份对一份时保底.
function voteDistribution(votes, shouldGuarantee) {
  const total = [...votes.values()].reduce((a, b) => a + b)
  const isGuaranteed = shouldGuarantee && total === 3 && votes.size === 2
  return [...votes].map(([value, amount]) => {
    const p = amount / total
    return [value, p, isGuaranteed ? Number(amount === 2) : p]
  })
}
function traits(n, slot, all, extras, shouldGuarantee) {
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
  if (votes.size > 1) return voteDistribution(votes, shouldGuarantee)
  const total = votes.values().next().value
  const clean = extras.filter((x) => !x.mat && !x.t.some(Boolean)).length
  const p = Math.min(1, total * RULES.base + clean * RULES.cleanBonus)
  return [
    [votes.keys().next().value, p],
    ['', 1 - p],
  ].filter((x) => x[1] > 0)
}
/**
 * 枚举融合结果. p 用于面板展示, drawWeight 用于实际抽取.
 */
function distribution([a, b, ...rest], { shouldGuarantee = RULES.shouldGuarantee } = {}) {
  const extras = rest.filter(Boolean),
    all = [a, b, ...extras]
  const matches = (n) => extras.filter((x) => x.n === n).length
  const species =
    a.n === b.n
      ? [[a.n, 1]]
      : voteDistribution(new Map([[a.n, 1 + matches(a.n)], [b.n, 1 + matches(b.n)]]), shouldGuarantee)
  const h = Math.max(a.a, b.a)
  const skill = rating([a.a, b.a, h + 1, h - 1, h - 2], RULES.skill)
  const activity = rating([a.b, b.b, a.b + 1, b.b + 1], RULES.activity)
  const results = []
  function expand(n, axes, values, prob, drawWeight) {
    if (!axes.length) {
      results.push({ x: item(n, ...values), p: prob, drawWeight })
      return
    }
    const [axis, ...tail] = axes
    for (const [v, w, weight = w] of axis)
      expand(n, tail, [...values, v], prob * w, drawWeight * weight)
  }
  for (const [n, w, weight = w] of species)
    expand(
      n,
      [skill, activity, ...[0, 1, 2, 3].map((j) => traits(n, j, all, extras, shouldGuarantee))],
      [],
      w,
      weight,
    )
  return results.sort((a, b) => b.p - a.p)
}
/**
 * 按实际权重抽样, 不让浮点尾差落到被保底规则排除的结果上.
 */
function draw(results) {
  let r = Math.random()
  let last
  for (const { x, p, drawWeight = p } of results) {
    if (!drawWeight) continue
    last = x
    if ((r -= drawWeight) < 0) return x
  }
  return last
}
/**
 * 面板的二比一份额显示为 66.7%, 其他概率保留原有精度.
 */
function formatProbability(p, digits = 4) {
  return Math.abs(p - 2 / 3) < 1e-10 ? '66.7%' : +(p * 100).toFixed(digits) + '%'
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
/**
 * 校验背包配方并返回实际抽取使用的概率分布.
 */
function previewFusion(g, set, options) {
  const inputs = set.filter(Boolean),
    [a, b] = set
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
  return distribution(set, options)
}
/**
 * 执行一次背包融合, 保留用过的主体并消耗辅料.
 */
function combine(g, set, options) {
  const [a, b, ...rest] = set
  const x = register(g, draw(previewFusion(g, set, options)))
  a.used = b.used = x.bred = true
  g.bag = g.bag.filter((y) => !rest.includes(y))
  g.bag.unshift(x)
  return x
}

const isProduct = (x) => perfect(x) && count(x) >= GOD.productGoldCount

/**
 * 上帝模式图鉴, 下标加一为命令行编号.
 */
export const CATALOG = {
  blank: names,
  gold: RULES.gold,
  material: [...supply, ...mutagens],
}

/**
 * 创建独立的空背包和累计统计.
 */
export function createGodGame() {
  return {
    bag: [],
    serial: 0,
    shouldGuarantee: RULES.shouldGuarantee,
    stats: { fusions: 0, blanks: 0, junk: 0, extras: 0, products: 0 },
  }
}

/**
 * 恢复上帝模式, 防止错误存档被自动覆盖.
 */
export function restoreGodGame(game) {
  if (
    !Array.isArray(game?.bag) ||
    typeof game.shouldGuarantee !== 'boolean' ||
    !Number.isSafeInteger(game.serial) ||
    game.serial < 0 ||
    !Object.keys(createGodGame().stats).every(
      (key) => Number.isSafeInteger(game.stats?.[key]) && game.stats[key] >= 0,
    ) ||
    !game.bag.every(
      (x) =>
        Number.isSafeInteger(x?.id) &&
        x.id > 0 &&
        x.id <= game.serial &&
        Array.isArray(x.t) &&
        x.t.length === 4,
    ) ||
    new Set(game.bag.map((x) => x.id)).size !== game.bag.length
  )
    throw Error('上帝模式存档格式无效, 已保留原文件')
  return game
}

/**
 * 检查指定种类能否持有该金词条.
 */
export function canEquipGold(name, trait) {
  return RULES.gold.includes(trait) && pools(name).some((pool) => pool.includes(trait))
}

function makeJunk() {
  const x = item(pick(names), RULES.cap, RULES.cap)
  const slot = pick(GOD.junkSlots)
  x.t[slot] = pick(pools(x.n)[slot].filter((t) => !gold(t, slot)))
  return x
}

/**
 * 免费批量领取物品. 所有异常物均有完整主体次数.
 */
export function grantItems(game, kind, { name, trait, amount = 1 }) {
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > GOD.maxBatch)
    throw Error('单次数量应为 1 到 ' + GOD.maxBatch + ' 的整数')
  let make
  if (kind === 'material' && CATALOG.material.includes(name)) make = () => item(name)
  else if (kind === 'junk') make = makeJunk
  else if (kind === 'blank' && (name === undefined || names.includes(name)))
    make = () => randomBlank(name)
  else if (kind === 'gold' && names.includes(name)) {
    if (!canEquipGold(name, trait)) throw Error('该种类不支持此金词条, 输入 lg ' + name + ' 查看')
    const slot = pools(name).findIndex((pool) => pool.includes(trait))
    make = () => {
      const x = randomBlank(name)
      x.t[slot] = trait
      return x
    }
  } else throw Error('无效的购买品种或材料')
  const items = Array.from({ length: amount }, () => ({ ...make(), id: ++game.serial }))
  game.bag.push(...items)
  return items
}

function category(x) {
  if (x.mat) return 'material'
  if (count(x)) return 'gold'
  if (!x.t.some(Boolean)) return 'blank'
  if (perfect(x)) return 'junk'
  return 'other'
}

/**
 * 按物品类别或剩余主体次数筛选背包.
 */
export function inventory(game, filter) {
  if (!filter) return game.bag
  if (filter === '1' || filter === '0')
    return game.bag.filter((x) => !x.mat && Number(!x.used) === Number(filter))
  return game.bag.filter((x) => category(x) === filter)
}

/**
 * 统计库存中仍然持有的双五三金及以上成品.
 */
export function productCount(game) {
  return game.bag.filter(isProduct).length
}

function options(game) {
  return { shouldGuarantee: game.shouldGuarantee }
}

/**
 * 汇总各品种, 词条, 双五和成品的边际概率.
 */
export function previewGod(game, set) {
  const totals = new Map()
  function add(label, p) {
    totals.set(label, (totals.get(label) || 0) + p)
  }
  for (const { x, p } of previewFusion(game, set, options(game))) {
    add(x.n, p)
    for (const trait of x.t) if (trait) add(trait, p)
    if (perfect(x)) add('55', p)
    if (isProduct(x)) add('55成品', p)
  }
  return totals
}

/**
 * 统计主体机会和辅料消耗. 已使用的主体再次作为辅料时不重复计入主体.
 */
export function fuseGod(game, set) {
  const result = combine(game, set, options(game))
  const stats = game.stats
  stats.fusions++
  stats.extras += set.length - 2
  for (const x of set.slice(0, 2)) {
    if (category(x) === 'blank') stats.blanks++
    if (category(x) === 'junk') stats.junk++
  }
  if (isProduct(result)) stats.products++
  return result
}

export {
  formatProbability,
  randomBlank,
  previewFusion,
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

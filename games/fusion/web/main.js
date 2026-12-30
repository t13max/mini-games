import {
  names,
  materials,
  mutagens,
  supply,
  animals,
  mutation,
  targetName,
  RULES,
  SHOP,
  role,
  pools,
  gold,
  count,
  perfect,
  item,
  sell,
  fmt,
  valid,
  distribution,
  formatProbability,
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
} from '../core/index.js'
import './style.css'
import view from './scene.html?raw'
document.body.insertAdjacentHTML('afterbegin', view)
const $ = (id) => document.getElementById(id),
  key = 'mini-games:fusion:v1'
let timer,
  game,
  god = false,
  tab = 0,
  target = -1,
  query = '',
  filter = '',
  page = 0
let slots = Array(5).fill(null),
  lab = slots.slice()
const qualifies = (x, o) => matches(x, o, slots)
try {
  const data =
    localStorage.getItem(key) ?? localStorage.getItem('star-lake-fusion-v2')
  game = data ? restore(JSON.parse(data)) : fresh()
} catch {
  game = fresh()
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(game))
  } catch {
    notify('浏览器未允许存档，本次进度仅在当前页面有效')
  }
}
function notify(msg) {
  clearTimeout(timer)
  $('toast').textContent = msg
  $('toast').hidden = false
  timer = setTimeout(() => ($('toast').hidden = true), 2400)
}
const tags = (o) =>
  o.t
    .filter(Boolean)
    .map((t) => '<span class="tag gold">' + t + '</span>')
    .join('')
function guideBuilds() {
  openBox(
    '毕业搭配参考',
    '<p class="muted">按社区攻略和同类用途推荐。战斗型按输出流派分配，枪械用神枪手，异常用念力小子。四金与异象组合为模拟扩展。</p><select id="lookup" aria-label="选择异常物">' +
      options(names, game.orders[game.tracked]?.n || names[0]) +
      '</select><div id="list"></div><p><a target="_blank" rel="noopener" href="https://oh-hub.com/wiki/best-pve-traits-for-combat-deviations">战斗攻略</a> · <a target="_blank" rel="noopener" href="https://oh-hub.com/wiki/best-traits-for-crafting-deviations">造物攻略</a> · <a target="_blank" rel="noopener" href="https://www.reddit.com/r/OnceHumanOfficial/comments/1xvw0gy/territory_deviation_setup_that_keeps_your_base/">领地实测</a></p>',
  )
  $('lookup').onchange = () => {
    $('list').innerHTML = recipes($('lookup').value)
      .map((o) => {
        const agent = o.t[3] + '诱变剂-' + o.n
        const needs = [
          supply.find((n) => materials[n] === o.t[2]),
          mutagens.includes(agent) ? agent : o.t[3] && o.n + '·' + o.t[3],
        ].filter(Boolean)
        return (
          '<div class="order"><b>55' +
          count(o) +
          ' 金 · ' +
          o.style +
          '</b><p>' +
          tags(o) +
          '</p><small>材料参考 · ' +
          needs.join('、') +
          '</small></div>'
        )
      })
      .join('')
  }
  $('lookup').onchange()
}
function track(i) {
  game.tracked = game.tracked === i ? null : i
  save()
  render()
}
function orderView() {
  $('main').insertAdjacentHTML(
    'beforeend',
    '<p class="muted">商店求购 · 按品种、双五和全部词条精确交付，剩余 0 次或 1 次均可。先取回仓内物品。跟踪后刷新可买到对应素材。</p>' +
      game.orders
        .map((o, i) => {
          const ok = game.bag.some((x) => qualifies(x, o))
          return (
            '<div class="row order">' +
            icon(o) +
            '<div><h3>' +
            o.n +
            ' · 55' +
            count(o) +
            ' 金</h3><small>' +
            o.style +
            ' · 不限融合次数</small><p>' +
            tags(o) +
            '</p>' +
            batt(o.reward) +
            '</div>' +
            (o.done
              ? ''
              : '<button data-action="track" data-args="' +
                i +
                '">' +
                (game.tracked === i ? '取消跟踪' : '跟踪') +
                '</button>') +
            '<button ' +
            (ok && !o.done ? 'class="primary"' : 'disabled') +
            ' data-action="deliver" data-args="' +
            i +
            '">' +
            (o.done ? '已交付' : ok ? '选择交付' : '待融合') +
            '</button></div>'
          )
        })
        .join(''),
  )
}
function deliver(i) {
  const o = game.orders[i]
  if (o.done) return
  openBox(
    '交付一只 · 收取 ' + fmt(o.reward) + ' 电池',
    game.bag
      .filter((x) => qualifies(x, o))
      .map((x) =>
        card(
          x,
          '<button data-action="complete" data-args="' +
            i +
            ',' +
            x.id +
            '">确认交付 · 剩 ' +
            (x.used ? 0 : 1) +
            ' 次</button>',
        ),
      )
      .join(''),
  )
}
function complete(i, id) {
  const o = game.orders[i],
    x = game.bag.find((y) => y.id === id)
  if (!x || o.done || !qualifies(x, o)) return
  tradeIn(game, i, x, slots)
  closeBox()
  save()
  render()
  notify('已交付 · +' + fmt(o.reward) + ' 电池')
}
function renew() {
  if (game.cash < SHOP.orderFee) return notify('电池不足')
  if (!confirm('用 ' + fmt(SHOP.orderFee) + ' 电池更换全部求购单？')) return
  refreshMarket(game, true)
  save()
  render()
}
function scene() {
  let seed = 25
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  $('stars').innerHTML = many(
    200,
    () =>
      '<circle fill="#defff8" opacity="' +
      rnd() +
      '" cx="' +
      rnd() * 1500 +
      '" cy="' +
      rnd() * 205 +
      '" r="' +
      (rnd() * 1.45 + 0.3) +
      '"/>',
  )
  $('forest').innerHTML =
    many(155, (i) => {
      const x = i * 10,
        s = (0.4 + rnd()) * (0.18 + Math.abs(x - 750) / 450)
      return (
        '<use href="#tree" fill="' +
        (i % 2 ? '#102c40' : '#0c2436') +
        '" transform="translate(' +
        x +
        ' ' +
        (315 - s * 79) +
        ') scale(' +
        s +
        ')"/>'
      )
    }) +
    many(
      80,
      () =>
        '<rect fill="#79e8ed" opacity=".3" x="' +
        rnd() * 1500 +
        '" y="' +
        (300 + rnd() * 57) +
        '" width="' +
        rnd() * 49 +
        '" height="1"/>',
    )
  $('lamps').innerHTML = many(
    60,
    () =>
      '<circle cx="' +
      rnd() * 1500 +
      '" cy="' +
      (200 + rnd() * 150) +
      '" r="' +
      rnd() * 2 +
      '"/>',
  )
}
function icon(x) {
  const i = names.indexOf(x.n)
  const c =
    ['#88e0ff', '#d8adff', '#ffd26e', '#89bbff', '#ffad8e', '#90efce'][i % 6] ||
    '#ffc782'
  const face =
    '<g fill="#142139"><ellipse cx="42" cy="52" rx="3" ry="5"/><ellipse cx="58" cy="52" rx="3" ry="5"/><path d="M46 60q4 5 8 0" stroke="#142139" stroke-width="2" fill="none"/></g>'
  const shapes = [
    '<path d="M49 52Q-3 -14 9 36Q12 53 32 54Q6 72 29 81Q45 83 49 52M51 52Q103 -14 91 36Q88 53 68 54Q94 72 71 81Q55 83 51 52"/><path fill="#3b6fbe" d="M42 48 16 28Q17 50 42 48M58 48 84 28Q83 50 58 48M44 56 29 74 30 62ZM56 56 71 74 70 62Z"/><path d="M39 21Q52 31 50 66Q48 31 61 21" fill="none" stroke="#d4fffa" stroke-width="3"/>',
    '<path d="M18 54Q17 12 50 14Q83 12 82 54Q54 65 18 54"/><path fill="none" stroke="' +
      c +
      '" stroke-width="6" d="M29 54q-10 11 1 25M49 55q10 10 0 31M67 54q-8 15 6 22"/>' +
      face,
    '<path d="M10 66Q16 55 18 39Q22 18 48 20Q78 20 81 43Q83 55 91 65Q94 82 51 78Q4 81 10 66"/><ellipse fill="#fff8d6" cx="35" cy="33" rx="10" ry="5" transform="rotate(-22 35 33)"/>' +
      face,
    '<path d="M20 48 14 11 39 29Q50 23 61 29L86 11 80 48 88 60 50 87 12 60Z"/><path fill="#eaffff" d="M25 42 50 56 75 42 62 69 50 77 38 69Z"/>' +
      face,
    '<circle cx="25" cy="31" r="16"/><circle cx="75" cy="31" r="16"/><circle cx="50" cy="52" r="34"/><ellipse cx="50" cy="62" rx="18" ry="13" fill="#fff4da"/>' +
      face,
    '<path d="M16 48 18 11 38 29Q50 24 62 29L82 11 84 48Q93 82 50 82Q7 82 16 48"/><path stroke="#795e95" stroke-width="4" d="M41 30v9m9-11v12m9-10v9"/>' +
      face,
    '<path d="M50 4 60 23 79 14 77 37 97 50 77 59 81 83 60 76 50 96 40 76 19 83 23 59 3 50 23 37 21 14 40 23Z"/><circle cx="50" cy="50" r="27" fill="#fff0b8"/>' +
      face,
    '<path d="M12 57Q23 4 52 32Q75 55 88 21Q96 74 60 65Q28 43 12 79Z"/><circle cx="25" cy="49" r="4" fill="#132c48"/>',
    '<path d="M47 80Q12 79 31 50L48 14Q59 1 66 17L70 45Q88 89 47 80"/><path d="M32 43 53 11 68 44" fill="#fff5ef" opacity=".5"/>' +
      face,
  ]
  const unique = {
    电鳗: '<path d="M15 69Q26 17 49 51T86 19Q99 102 53 72Q27 56 15 83Z"/><path fill="#ffe476" d="M41 6 23 34H37L32 52 58 22H43L51 6Z"/><circle cx="82" cy="39" r="4" fill="#0c2945"/>',
    乖乖兔:
      '<ellipse cx="34" cy="30" rx="12" ry="27" transform="rotate(-15 34 30)"/><ellipse cx="66" cy="30" rx="12" ry="27" transform="rotate(15 66 30)"/><ellipse cx="50" cy="58" rx="34" ry="26"/>' +
      face,
  }
  const shape =
    unique[x.n] ||
    (x.mut
      ? '<path fill="#e0a6fe" d="M36 9H64V20H60V39L82 71Q88 87 73 87H27Q12 87 18 71L40 39V20H36Z"/><path fill="#9454bc" d="M36 52H64L78 77H22Z"/><circle cx="45" cy="64" r="4" fill="white"/>'
      : animals.includes(x.n)
        ? shapes[4]
        : x.mat
          ? '<path d="M15 30 50 13 85 30V72L50 89 15 72Z"/><path stroke="#905734" fill="none" stroke-width="5" d="M15 30 50 49 85 30M50 49V89M31 22 67 40V60"/>'
          : shapes[
              { 异维大猫: 5, 乖乖兔: 4, 电鳗: 7, 凝视的黑猫: 5 }[x.n] ??
                i % shapes.length
            ])
  return (
    '<svg class="art" viewBox="0 0 100 100" aria-hidden="true" fill="' +
    c +
    '"><ellipse cx="50" cy="91" rx="32" ry="5" fill="#020e1a66"/>' +
    shape +
    '</svg>'
  )
}
const label = (x) => (x.mat ? '材料' : x.a + ' / ' + x.b)
const notes = (x) => x.t.filter(Boolean).join(' · ') || '白板'
const batt = (v) => '<span class="batt">' + fmt(v) + '</span>'
const chosen = () => (god ? lab : slots)
function openBox(title, body) {
  $('modal').innerHTML =
    '<div class="row"><h2>' +
    title +
    '</h2><button aria-label="关闭" data-action="closeBox">×</button></div>' +
    body
  if (!$('modal').open) $('modal').showModal()
}
function closeBox() {
  $('modal').close()
}
function mode(g) {
  god = g
  tab = 0
  target = -1
  filter = query = ''
  render()
}
function resetSlots() {
  chosen().fill(null)
  target = -1
  render()
}
function render() {
  $('cash').textContent = god ? '无限' : fmt(game.cash) + ' 电池'
  $('modes').innerHTML = ['游玩模式', '上帝模式']
    .map(
      (v, i) =>
        '<button class="' +
        (+god === i ? 'on' : '') +
        '" data-action="mode" data-args="' +
        !!i +
        '">' +
        v +
        '</button>',
    )
    .join('')
  const set = chosen()
  ;['left', 'right'].forEach((id, i) => {
    const x = set[i]
    $(id).innerHTML =
      '<button class="socket" data-action="choose" data-args="' +
      i +
      '" aria-label="选择主体' +
      (i ? 'B' : 'A') +
      '"><span>' +
      (x ? icon(x) : '＋') +
      '</span></button><b>' +
      (x ? x.n + ' ' + label(x) : '主体 ' + (i ? 'B' : 'A')) +
      '</b><small>' +
      (x ? notes(x) : '点击选择异常物') +
      '</small>'
  })
  $('mats').innerHTML = set
    .slice(2)
    .map(
      (x, i) =>
        '<button class="mat" aria-label="材料 ' +
        (i + 1) +
        '" data-action="choose" data-args="' +
        (i + 2) +
        '"><span>' +
        (x ? icon(x) + '<i>' + (x.mut ? mutation(x.n) : x.n) + '</i>' : '＋') +
        '</span></button>',
    )
    .join('')
  $('go').textContent = god ? '试融一次' : '⚡ 立即融合'
  $('go').disabled = !(set[0] && set[1])
  if (god) {
    preview()
    return
  }
  $('main').innerHTML =
    '<div class="row tools"><div class="tabs">' +
    ['我的背包 ' + game.bag.length, '商店', '出售', '求购单']
      .map(
        (s, i) =>
          '<button class="' +
          (tab === i ? 'on' : '') +
          '" data-action="switchTab" data-args="' +
          i +
          '">' +
          s +
          '</button>',
      )
      .join('') +
    '</div><div class="row">' +
    (tab === 1
      ? '<button data-action="refresh">↻ 刷新 ' +
        batt(SHOP.refresh) +
        '</button>'
      : '') +
    '<input id="search" placeholder="名称 / 词条"><select aria-label="筛选" id="filter"><option value="">全部</option><option>可作主体</option><option>白板</option><option>双五</option><option>金词条</option><option>材料</option><option>诱变剂</option><option>动物</option><option>已融合</option></select></div></div><div id="hint"></div><div class="grid" id="cards"></div>'
  if (tab === 0)
    $('search').insertAdjacentHTML(
      'beforebegin',
      '<button class="catch" data-action="capture">免费捕捉</button>',
    )
  if (tab === 3) {
    $('search').parentElement.innerHTML =
      '<button data-action="guideBuilds">毕业图鉴</button><button data-action="renew">↻ 换单 ' +
      batt(SHOP.orderFee) +
      '</button>'
    return orderView()
  }
  const tracked = game.orders[game.tracked]
  if (tracked)
    $('hint').insertAdjacentHTML(
      'beforebegin',
      '<div class="row order"><span>求购 · ' +
        tracked.n +
        ' · 55' +
        count(tracked) +
        ' 金<br>' +
        tags(tracked) +
        '</span><button data-action="switchTab" data-args="3">' +
        (game.bag.some((x) => qualifies(x, tracked)) ? '可交付' : '查看订单') +
        '</button></div>',
    )
  $('search').value = query
  $('filter').value = filter
  cards()
}
function switchTab(i) {
  tab = i
  target = -1
  filter = query = ''
  render()
}
function choose(i) {
  if (god) return edit(i)
  if (slots[i]) {
    slots[i] = null
    target = -1
    render()
    return
  }
  target = i
  tab = 0
  filter = query = ''
  render()
  $('main').scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}
function card(x, action = '') {
  const k = count(x),
    placed = slots.includes(x)
  return (
    '<div class="card ' +
    (k ? 'rich ' : '') +
    (placed ? 'selected' : '') +
    '"><div class="row"><span class="stats" title="异能 / 活性">' +
    label(x) +
    '</span><small class="' +
    (k ? 'gold' : '') +
    '">' +
    (x.used
      ? '剩 0 次'
      : x.mut
        ? '诱变剂'
        : x.mat
          ? animals.includes(x.n)
            ? '动物'
            : '家具'
          : x.bred
            ? '剩 1 次' + (k ? ' · ' + k + '金' : '')
            : (k ? k + ' 金 · ' : '') + RULES.labels[role(x.n)]) +
    '</small></div>' +
    icon(x) +
    '<h3>' +
    x.n +
    '</h3><div class="tags">' +
    (x.t.some(Boolean)
      ? x.t
          .map((t, i) =>
            t
              ? '<span class="tag ' +
                (gold(t, i) ? 'gold' : '') +
                '">' +
                t +
                '</span>'
              : '',
          )
          .join('')
      : '<span class="tag">白板</span>') +
    '</div>' +
    action +
    '</div>'
  )
}
function slotFor(x) {
  if (target >= 0) return target < 2 && (x.used || x.mat) ? -1 : target
  return slots.findIndex((s, i) => !s && (i >= 2 || (!x.used && !x.mat)))
}
function cards() {
  $('hint').innerHTML =
    target < 0
      ? ''
      : '<div class="row"><b class="mint">选择' +
        (target < 2
          ? '主体 ' + (target ? 'B' : 'A')
          : '材料 ' + (target - 1) + '（将消耗）') +
        '</b><button data-action="cancelTarget">取消</button></div>'
  if (tab === 2) {
    const size = recycleList().length
    $('hint').innerHTML =
      '<div class="row recycle"><small>随时出售，最低 ' +
      fmt(SHOP.minResale) +
      ' 电池。批量回收检查整个背包，保留白板、带 5 和金词条。</small><button data-action="recycle" ' +
      (size ? '' : 'disabled') +
      '>回收杂词条 ' +
      size +
      '</button></div>'
  }
  const list = (tab === 1 ? game.shop : game.bag).filter(
    (x) =>
      (x.n + notes(x)).includes(query.trim()) &&
      (!filter ||
        {
          可作主体: !x.used && !x.mat,
          白板: !x.t.some(Boolean),
          双五: perfect(x),
          金词条: count(x),
          材料: x.mat,
          诱变剂: x.mut,
          动物: animals.includes(x.n),
          已融合: x.used,
        }[filter]),
  )
  $('cards').innerHTML =
    list
      .map((x) => {
        const i = slotFor(x),
          placed = slots.includes(x)
        const disabled =
          tab === 2
            ? placed
            : tab === 1
              ? x.price > game.cash
              : !placed && i < 0
        const action =
          tab === 1
            ? '买入 ' + batt(x.price)
            : tab === 2
              ? placed
                ? '已放入仓'
                : '出售 ' + batt(sell(x))
              : placed
                ? '取回'
                : i < 0
                  ? '不可放入'
                  : i < 2
                    ? '＋ 放入主体 ' + (i ? 'B' : 'A')
                    : '＋ 放入材料'
        return card(
          x,
          '<button ' +
            (disabled ? 'disabled' : '') +
            ' data-action="act" data-args="' +
            x.id +
            '">' +
            action +
            '</button>',
        )
      })
      .join('') || '<p class="muted">暂无符合条件的物品</p>'
}
function sellOne(x) {
  if (slots.includes(x) || !game.bag.includes(x)) return
  sellItems(game, [x], slots)
  save()
  render()
  notify('已出售 ' + x.n + ' · +' + fmt(sell(x)) + ' 电池')
}
function act(id) {
  const list = tab === 1 ? game.shop : game.bag,
    x = list.find((a) => a.id === id)
  if (!x) return
  if (tab === 0) {
    if (slots.includes(x)) slots[slots.indexOf(x)] = null
    else {
      const i = slotFor(x)
      if (i < 0) return
      slots[i] = x
      if (x.mut && valid(slots) && slots[0] && slots[1]) {
        slots[i] = null
        return notify('请使用匹配主体，且仅限一份诱变剂')
      }
    }
    target = -1
    render()
    return
  }
  if (tab === 1) {
    if (game.cash < x.price) return
    buy(game, x)
    notify(x.n + ' 已收入背包')
  } else return sellOne(x)
  save()
  render()
}
function capture() {
  if (god) return
  const x = collect(game)
  save()
  switchTab(0)
  openBox(
    '捕捉成功 · 已放入背包',
    card(x) +
      '<div class="center catchActions"><button id="sellCatch">卖出 ' +
      batt(sell(x)) +
      '</button><button data-action="closeBox">留下</button><button class="primary" data-action="capture">再捕一只</button></div>',
  )
  $('sellCatch').onclick = () => {
    closeBox()
    sellOne(x)
  }
}
const recycleList = () => recyclable(game, slots)
function recycle() {
  const items = recycleList()
  if (!items.length) return
  const total = items.reduce((s, x) => s + sell(x), 0)
  openBox(
    '确认回收 ' + items.length + ' 只',
    '<p class="muted">以下异常物将从背包移除。白板、带 5、金词条、消耗品和仓内物品已排除。</p><div class="odds">' +
      items
        .map(
          (x) =>
            '<div class="row"><span>' +
            x.n +
            ' ' +
            label(x) +
            '<br><small>' +
            notes(x) +
            '</small></span>' +
            batt(sell(x)) +
            '</div>',
        )
        .join('') +
      '</div><div class="center"><button data-action="closeBox">取消</button><button class="primary" id="confirmSale">回收 · ' +
      fmt(total) +
      ' 电池</button></div>',
  )
  $('confirmSale').onclick = () => {
    sellItems(game, items, slots)
    closeBox()
    save()
    render()
    notify('已回收 ' + items.length + ' 只 · +' + fmt(total) + ' 电池')
  }
}
function restartGame() {
  if (
    !confirm('重玩会清空当前背包、电池、商店和订单，恢复初始进度。确定重玩？')
  )
    return
  game = fresh()
  slots.fill(null)
  lab.fill(null)
  clearTimeout(timer)
  $('toast').hidden = true
  save()
  closeBox()
  mode(false)
}
function refresh() {
  if (game.cash < SHOP.refresh) return notify('电池不足，可出售背包物品')
  refreshMarket(game)
  save()
  switchTab(1)
}
function fuse() {
  const set = chosen()
  if (!set[0] || !set[1]) return
  if (valid(set)) return notify(valid(set))
  const x = god ? draw(distribution(set)) : combine(game, set)
  if (!god) {
    slots.fill(null)
    save()
    switchTab(0)
  }
  openBox(
    god ? '试融结果' : '融合完成 · 已收入背包',
    card(x) +
      '<p class="muted">' +
      (god
        ? '本次试融不影响背包。'
        : '主体保留，可继续作为材料。已扣除投入的材料。') +
      '</p><div class="center"><button data-action="closeBox">关闭</button><button id="again" class="primary">用作主体 A</button></div>',
  )
  $('again').onclick = () => {
    chosen()[0] = x
    closeBox()
    render()
  }
}
function options(arr, v) {
  return arr
    .map(
      (t) =>
        '<option ' +
        (t === v ? 'selected' : '') +
        ' value="' +
        t +
        '">' +
        (t || '无') +
        '</option>',
    )
    .join('')
}
function edit(i) {
  let x = lab[i] || item(names[i], 5, 5)
  openBox(
    i < 2 ? '配置主体 ' + (i ? 'B' : 'A') : '配置消耗材料 ' + (i - 1),
    '<label>种类<select id="species">' +
      [1, 2, 3]
        .map(
          (j) =>
            '<optgroup label="' +
            RULES.labels[j] +
            '">' +
            options(
              names.filter((n) => role(n) === j),
              x.n,
            ) +
            '</optgroup>',
        )
        .join('') +
      (i >= 2
        ? '<optgroup label="家具与动物">' +
          options(supply, x.n) +
          '</optgroup><optgroup label="事件诱变剂">' +
          options(mutagens, x.n) +
          '</optgroup>'
        : '') +
      '</select></label><div id="fields"></div><div class="row"><button id="remove">移除</button><button class="primary" id="apply">放入融合仓</button></div>',
  )
  function fields() {
    const ranks = Array.from({ length: RULES.cap }, (_, i) => i + 1)
    $('fields').innerHTML = x.mat
      ? '<p class="mint">' + notes(x) + '</p>'
      : '<div class="row"><label>异能评级<select id="a">' +
        options(ranks, x.a) +
        '</select></label><label>活性评级<select id="b">' +
        options(ranks, x.b) +
        '</select></label></div>' +
        pools(x.n)
          .map((ts, j) =>
            ts.length
              ? '<label>' +
                ['通用特性', '类型特性', '家具 / 动物', '异色（模拟）'][j] +
                '<select id="t' +
                j +
                '">' +
                options(['', ...ts], x.t[j]) +
                '</select></label>'
              : '',
          )
          .join('')
  }
  function read() {
    if (!x.mat)
      x = item(
        x.n,
        +$('a').value,
        +$('b').value,
        ...x.t.map((t, j) => $('t' + j)?.value || ''),
      )
  }
  fields()
  $('species').onchange = (e) => {
    read()
    const n = e.target.value
    x = item(
      n,
      x.a || 5,
      x.b || 5,
      ...pools(n).map((ts, j) => (!x.mat && ts.includes(x.t[j]) ? x.t[j] : '')),
    )
    fields()
  }
  $('remove').onclick = () => {
    lab[i] = null
    closeBox()
    render()
  }
  $('apply').onclick = () => {
    read()
    lab[i] = x
    closeBox()
    render()
  }
}
function example() {
  lab = [
    item('远归之蝶', 5, 5, '电表倒转2', '', '', '星月夜'),
    item('活性凝胶', 5, 5, '', '神枪手'),
    item('简易洗手台'),
    item('简易洗手台'),
    item('远归之蝶', 1, 1),
  ]
  render()
}
const pct = (p) =>
  p > 0 && p < 0.000001 ? '＜0.0001%' : formatProbability(p)
function preview() {
  $('main').innerHTML =
    '<div class="row"><h2>融合预测 <small>模拟概率</small></h2><button data-action="example">载入示例</button></div><p class="muted">可自由配置两个主体与三件材料。评级与异色使用估算模型，详见指南。</p><div id="report"></div>'
  if (!lab[0] || !lab[1]) return
  if (valid(lab)) {
    $('report').textContent = valid(lab)
    return
  }
  const rows = distribution(lab),
    sum = (f) => pct(rows.reduce((s, r) => s + (f(r.x) ? r.p : 0), 0))
  const summary = [
    ['双五', perfect],
    ['553 金', (x) => perfect(x) && count(x) === 3],
    ['554 金', (x) => perfect(x) && count(x) === 4],
    ['白板', (x) => !x.t.some(Boolean)],
  ]
  $('report').innerHTML =
    '<div id="summary">' +
    summary
      .map(([s, f]) => '<div>' + s + '<b>' + sum(f) + '</b></div>')
      .join('') +
    '</div><details open><summary>各品种与词条出现概率</summary><div class="odds" id="parts"></div></details><h3>完整结果 · ' +
    rows.length +
    ' 种</h3><div class="odds" id="results"></div><button id="more">查看更多</button>'
  const parts = new Map()
  rows.forEach(({ x, p }) =>
    [
      x.n,
      ...x.t.map(
        (t, i) => t && ['通用 · ', '类型 · ', '附加 · ', '异色 · '][i] + t,
      ),
    ]
      .filter(Boolean)
      .forEach((k) => parts.set(k, (parts.get(k) || 0) + p)),
  )
  const line = (name, p) =>
    '<div class="row"><span>' +
    name +
    '</span><b class="mint">' +
    pct(p) +
    '</b></div>'
  $('parts').innerHTML = [...parts].map(([k, v]) => line(k, v)).join('')
  page = 0
  $('more').onclick = () => {
    $('results').insertAdjacentHTML(
      'beforeend',
      rows
        .slice(page, page + 40)
        .map(({ x, p }) => line(x.n + '　' + label(x) + '　' + notes(x), p))
        .join(''),
    )
    page += 40
    $('more').hidden = page >= rows.length
  }
  $('more').click()
}
function help() {
  openBox(
    '融合指南',
    '<p>数字依次为异能 / 活性。55 表示双五，553 金表示双五且有三个金色词条。多等级词条仅保留最高档。</p><p>游玩模式中，点背包卡片下方按钮依次装入，也可先点指定仓位。再次点仓位取回。融合立即完成，两个主体保留但次数耗尽，三格选填材料会被消耗。已融合的异常物仍能出售或用作材料。</p><p>背包里可以无限免费捕捉，每次获得一只异常物，有机会获得白板或单金。出售页可单卖或批量回收杂词条。刷新页面保留存档，点击重玩并确认后才重置。</p><p>商店每次刷新花费 ' +
      fmt(SHOP.refresh) +
      ' 电池。报价浮动 ±' +
      Math.round(SHOP.spread * 100) +
      '%，回收价按买价折算。金色分类、价格和初始资金属于本地游戏设定。进度保存在此浏览器。K 为千，M 为百万。普通白板约 60–80K，单 5 和热门品种有溢价。双五杂词条基价 1M，普通双五三金 5M，异象专属双五三金 25M。求购单只收 553 金或 554 金，必须匹配全部指定词条，允许交付已耗尽次数的异常物。</p><p>每次可选一份事件诱变剂。仅在产出匹配品种时赋予对应特性，其他品种不会获得，材料仍会消耗。月之预兆与逆轨星临不能遗传，其他事件特性也暂按此模拟。</p><h3>模型范围</h3><p>主体种类平分基础概率，同种材料提高对应权重。通用、类型、家具或动物分组计算，单份基础 50%，无竞争时每只白板材料加 10 个百分点。组内不同词条按份数竞争。异能和活性分别抽取。</p><p>评级参考社区模型，第四槽将部分异色独立计算，属于模拟扩展。暂未模拟全部异色、剧本技能、鱼类与技能诱变剂。种类或同组词条恰好为两份对一份时, 面板显示 66.7%, 抽取时必出多数项. 这是本地模拟规则.</p><p><a target="_blank" rel="noopener" href="https://www.taptap.cn/moment/718132234715924386">官方说明</a> · <a target="_blank" rel="noopener" href="https://www.taptap.cn/moment/732686739834930353">异象规则</a> · <a target="_blank" rel="noopener" href="https://www.oncehub.de/en/fusion">OnceHub 模型</a> · <a target="_blank" rel="noopener" href="https://xingchuan.wiki/once-human/deviants/traits/">特性表</a> · <a target="_blank" rel="noopener" href="https://xingchuan.wiki/once-human/deviants/fusion/">材料表</a></p><button id="restart">重新开局</button>',
  )
  $('restart').onclick = restartGame
}

const actions = {
  help,
  resetSlots,
  restartGame,
  fuse,
  track,
  deliver,
  complete,
  closeBox,
  mode,
  choose,
  switchTab,
  refresh,
  capture,
  guideBuilds,
  renew,
  cancelTarget() {
    target = -1
    render()
  },
  recycle,
  act,
  example,
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]')
  if (!btn) return
  const args =
    btn.dataset.args
      ?.split(',')
      .map((v) => (v === 'true' ? true : v === 'false' ? false : Number(v))) ||
    []
  actions[btn.dataset.action](...args)
})
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    query = e.target.value
    cards()
  }
})
document.addEventListener('change', (e) => {
  if (e.target.id === 'filter') {
    filter = e.target.value
    cards()
  }
})
scene()
save()
render()

import './style.css'
import markup from './scene.html?raw'
import cast from '../config/actors.json'
import greeting from '../config/letter.html?raw'
import { createTreasure } from '../core/treasure.js'
import { byId, portrait, reduced } from './dom.js'
import { bindMusic } from './music.js'
import { createScene } from './scene.js'
import { addStars, flyStar, fireworks, heal, ember } from './effects.js'

document.body.insertAdjacentHTML('afterbegin', markup)
const treasure = createTreasure(cast)
const actions = { openGift, makeWish }
const effects = { heal, ember }
const { actors, select, say } = createScene(cast, (actor) => {
  collect(actor)
  const { action, lines, effect } = actor.config
  if (action) actions[action]()
  else actor.say(lines[actor.index++ % lines.length])
  if (effect) effects[effect](actor)
})
addStars()
bindMusic(byId('music'))
byId('stars').textContent = '✦ 0 / ' + treasure.total
const title =
  treasure.total === 8 ? '集齐八颗星' : '集齐' + treasure.total + '颗星'
document.querySelector('#intro strong').textContent = title
byId('unwrap').onclick = openGift
const letter = byId('letter')
function collect(actor) {
  if (!treasure.collect(actor.config.id)) return
  flyStar(actor.marker)
  byId('guide').textContent =
    '★ 收到一颗星！  ' + treasure.found + ' / ' + treasure.total
  const complete = treasure.complete
  byId('stars').textContent = complete
    ? '✦ 打开礼物'
    : '✦ ' + treasure.found + ' / ' + treasure.total
  if (!reduced.matches)
    byId('stars').animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], 550)
  if (complete) {
    byId('gift').classList.add('ready')
    setTimeout(
      () => {
        select(null)
        fireworks()
        document.body.classList.add('won')
        document.querySelector('.eyebrow').textContent = 'HAPPY BIRTHDAY'
        if (!reduced.matches)
          document.querySelector('h1').animate(
            [
              { opacity: 0, scale: 0.4 },
              { opacity: 1, scale: 1.1, offset: 0.76 },
              { opacity: 1, scale: 1 },
            ],
            { duration: 900, delay: 300, fill: 'backwards' },
          )
      },
      reduced.matches ? 0 : 800,
    )
  }
}
function openGift() {
  const missing = treasure.missing
  const content = byId('content')
  if (missing.length) {
    content.innerHTML =
      '<h2>' +
      title +
      '</h2><p>点点四位朋友和四只异常物，集齐祝福就能拆开礼物。还差这些小伙伴哦。</p>'
    for (const id of missing) {
      const hint = document.createElement('button')
      const friend = actors.get(id)
      hint.textContent = friend.config.name
      hint.onclick = () => {
        letter.close()
        select(friend)
        friend.jump()
      }
      content.append(hint)
    }
  } else {
    content.innerHTML = greeting
  }
  letter.showModal()
}
byId('stars').onclick = openGift
function makeWish() {
  if (treasure.found < treasure.total)
    return say(
      '蛋糕',
      '先收集星星吧，还差 ' + (treasure.total - treasure.found) + ' 颗！',
      50,
      58,
    )
  const out = byId('cake').classList.toggle('out')
  byId('wish').lastChild.textContent = out ? '重新点亮' : '许个愿'
  if (out) {
    say(
      '',
      '愿兽兽的每个七日，都有我们一起冒险！',
      50,
      portrait.matches ? 34 : 42,
    )
    fireworks()
  }
}
byId('wish').onclick = makeWish

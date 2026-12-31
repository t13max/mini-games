import { phaseAt, STORIES } from '../core/party.js'
import { mountSprite, pick } from './sprite.js'

// 日常脚底坐标, 高度和合照坐标均相对画布. 有愿望的伙伴按顺序发言.
const CAST = [
  ['caimao', '菜猫', 12, 78, 27, 21, 79, '谁又偷我菜了!', '种啥都大丰收!'],
  ['wubao', '雾宝', 31, 66, 23, 33, 72, '这里再加一层!', '盖房永远不缺材料!'],
  ['afan', '阿凡', 27, 95, 29, 42, 88, '放着吧, 我来!', '今年少干点活!'],
  ['baishuang', '白霜', 60, 69, 24, 56, 73, '嗯? 已经明年了?', '发呆没人打扰~'],
  ['tongyao', '童谣', 69, 93, 30, 67, 89, '躺着也是一种贡献~', '躺平心安理得!'],
  ['shoushou', '兽兽', 88, 77, 29, 80, 77, '又炸了!', '下次一定出货!'],
  ['green', '青龙', 20, 56, 12, 15, 64, '我来浇水!'],
  ['red', '红龙', 40, 78, 14, 33, 92, '添把火!'],
  ['chaos-cat', '混沌猫', 79, 96, 13, 76, 95, '喵~'],
  ['doctor', '熊医生', 92, 92, 15, 87, 91, '医疗箱来了!'],
]
const WISHES = CAST.filter((row) => row[8])
const COLORS = ['#ff849a', '#fff695', '#65fff6', '#ffc678', '#dbacff']
const stage = document.querySelector('main')
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const clock = document.querySelector('#clock')
const fire = document.querySelector('#fire')
const count = document.querySelector('#count')
const photo = document.querySelector('#photo')
const back = document.querySelector('#back')
const music = document.querySelector('#music')
const audio = document.querySelector('audio')
const actors = document.querySelector('#actors')
const particles = []
let frame, last, started, phase, storyTimer, speaker
let nextBurst = 0
mountSprite(clock, 'clock')
mountSprite(fire, 'fire')
for (const [id, name, x, y, size, gx, gy, line] of CAST) {
  const button = document.createElement('button')
  button.className = 'actor'
  button.id = id
  button.setAttribute('aria-label', name)
  button.style.cssText = `--x:${x}%;--y:${y}%;--size:${size}cqh;--gx:${gx}%;--gy:${gy}%`
  button.innerHTML = '<i></i><span role="status"></span>'
  mountSprite(button, id)
  button.onclick = () =>
    playStory(STORIES.find((story) => story[0][0] === id) ?? [[id, line]])
  actors.append(button)
}

// 鼠标点到透明边缘时穿透到后方角色, 键盘用按钮自身的点击事件.
stage.addEventListener(
  'click',
  (e) => {
    if (!e.detail || started !== undefined) return
    e.stopPropagation()
    pick(e)?.click()
  },
  true,
)

function center(element) {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2 }
}
function silence() {
  if (speaker) {
    speaker.querySelector('span').textContent = ''
    speaker.classList.remove('speaking')
    speaker = undefined
  }
}
function say(id, text) {
  silence()
  speaker = document.getElementById(id)
  speaker.classList.add('speaking')
  speaker.querySelector('span').textContent = text
  speaker
    .querySelector('i')
    .animate(
      [{ translate: '0 0' }, { translate: '0 -9%' }, { translate: '0 0' }],
      430,
    )
}
function stoke() {
  fire.firstChild.animate(
    [{ transform: 'scaleY(1.55)' }, { transform: 'none' }],
    900,
  )
  burst(center(fire), '#ffae39', 65, 240, true)
}
fire.onclick = stoke

function act(id) {
  const actor = document.getElementById(id)
  const point = center(actor)
  switch (id) {
    case 'shoushou':
      point.x -= actor.offsetWidth * 0.25
      burst(point, '#fd86ff', 70, 180)
      actor.animate(
        [
          { filter: 'brightness(3)' },
          { rotate: '6deg' },
          { rotate: '-5deg', filter: 'brightness(.6)' },
          { rotate: '0deg' },
        ],
        850,
      )
      document
        .querySelector('#doctor')
        .animate(
          [
            { transform: 'none' },
            { transform: 'translate(-10cqw, -9cqh)', offset: 0.32 },
            { transform: 'translate(-10cqw, -9cqh)', offset: 0.8 },
            { transform: 'none' },
          ],
          3500,
        )
      break
    case 'red':
    case 'afan':
      stoke()
      break
    case 'tongyao':
    case 'chaos-cat':
      actor.animate(
        [
          { rotate: '0deg' },
          { rotate: '-9deg' },
          { rotate: '4deg' },
          { rotate: '0deg' },
        ],
        1500,
      )
      break
    case 'doctor':
      burst(point, '#ff7595', 20, 65, true)
      break
    case 'caimao':
    case 'green':
      burst(center(document.querySelector('#caimao')), '#8aff90', 28, 105, true)
      break
    case 'baishuang':
      burst(point, '#e3ffff', 45, 135)
      break
    case 'wubao':
      actor.animate(
        [{ rotate: '-6deg' }, { rotate: '7deg' }, { rotate: '0deg' }],
        { duration: 340, iterations: 3 },
      )
      point.x += actor.offsetWidth * 0.38
      burst(point, '#ffcd69', 36, 125)
  }
}
function scheduleStory() {
  storyTimer = setTimeout(
    () => playStory(STORIES[Math.floor(Math.random() * STORIES.length)]),
    11000 + Math.random() * 7000,
  )
}
function playStory(story) {
  clearTimeout(storyTimer)
  let index = 0
  function next() {
    if (index === story.length) {
      silence()
      scheduleStory()
      return
    }
    const [id, line] = story[index++]
    say(id, line)
    act(id)
    storyTimer = setTimeout(next, 1900)
  }
  next()
}
music.onclick = async () => {
  try {
    if (audio.paused) {
      audio.volume = 0.45
      await audio.play()
    } else {
      audio.pause()
      stopBell()
    }
    music.textContent = '♫'
    music.setAttribute('aria-pressed', String(!audio.paused))
  } catch (error) {
    music.textContent = '重试'
    console.error(error)
  }
}
// 钟声跟随音乐开关, 用同时衰减的泛音模拟一次敲击.
function ringBell() {
  const context = new AudioContext()
  const now = context.currentTime
  for (const frequency of [440, 889, 1324, 1886]) {
    const tone = context.createOscillator()
    const gain = context.createGain()
    tone.frequency.value = frequency
    gain.gain.setValueAtTime(0.08, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8)
    tone.connect(gain).connect(context.destination)
    tone.start()
    tone.stop(now + 3)
  }
  return context
}
let bell
function stopBell() {
  if (bell) {
    bell.close().catch(console.error)
    bell = undefined
  }
}
clock.onclick = () => {
  if (!audio.paused) bell = ringBell()
  clearTimeout(storyTimer)
  silence()
  for (const animation of stage.getAnimations({ subtree: true })) {
    if (animation.effect.getTiming().iterations !== Infinity) animation.cancel()
  }
  actors.inert = fire.inert = true
  stage.classList.add('party')
  started = performance.now()
  stoke()
}
function reset() {
  stopBell()
  clearTimeout(storyTimer)
  silence()
  actors.inert = fire.inert = false
  stage.classList.remove('party')
  started = phase = undefined
  photo.hidden = true
  count.textContent = ''
  particles.length = 0
}
back.onclick = () => {
  reset()
  clock.focus()
  scheduleStory()
}
function tick(now) {
  if (started === undefined) return
  const elapsed = now - started
  const current = phaseAt(elapsed, WISHES.length)
  if (current !== phase) {
    phase = current
    silence()
    count.textContent = ''
    if (phase === 'gather') say('baishuang', '嗯? 等等我!')
    else if (typeof phase === 'number') {
      stopBell()
      count.textContent = phase
      count.animate(
        [
          { scale: '.6', opacity: 0 },
          { scale: '1', opacity: 1 },
        ],
        300,
      )
    } else if (phase === 'photo') {
      photo.hidden = false
      back.focus({ preventScroll: true })
    } else {
      const row = WISHES[Number(phase.slice(4))]
      say(row[0], row[8])
      count.textContent = '2027'
    }
  }
  if (elapsed >= 6000 && now >= nextBurst) {
    const { left, top, width, height } = stage.getBoundingClientRect()
    const side = 0.07 + Math.random() * 0.23
    burst({
      x: left + width * (Math.random() < 0.5 ? side : 1 - side),
      y: top + height * (0.12 + Math.random() * 0.25),
    })
    nextBurst = now + (phase === 'photo' ? 1100 : 370)
  }
}
function burst(
  { x, y },
  color = COLORS[Math.floor(Math.random() * 5)],
  amount = 88,
  speed = 230,
  isFlame = false,
) {
  for (let i = 0; i < amount; i++) {
    const angle = isFlame
      ? -Math.PI / 2 + (Math.random() - 0.5) * 0.55
      : (2 * Math.PI * i) / amount
    const v = speed * (0.35 + 0.65 * Math.random())
    particles.push({
      x,
      y,
      color: i % 6 ? color : '#fffadd',
      vx: v * Math.cos(angle),
      vy: v * Math.sin(angle),
      gravity: 105,
      life: 0.6 + Math.random() * 0.65,
    })
  }
}
function dot({ x, y }, radius) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
}
function draw(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  tick(now)
  ctx.fillStyle = '#ffffffbb'
  for (let i = 0; i < 80; i++) {
    const x = (i * 173.12 + now * 0.012) % innerWidth
    const y = (i * 109.34 + now * 0.025 * (1 + (i % 3))) % innerHeight
    dot({ x, y }, 1 + (i % 3) * 0.65)
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]
    p.life -= dt
    if (p.life <= 0) {
      particles.splice(i, 1)
      continue
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += p.gravity * dt
    ctx.globalAlpha = Math.min(1, p.life * 2)
    ctx.strokeStyle = p.color
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  frame = requestAnimationFrame(draw)
}
function resize() {
  const ratio = Math.min(devicePixelRatio, 2)
  canvas.width = innerWidth * ratio
  canvas.height = innerHeight * ratio
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
}
window.onresize = resize
window.onpageshow = () => {
  resize()
  last = performance.now()
  frame = requestAnimationFrame(draw)
  scheduleStory()
}
window.onpagehide = () => {
  cancelAnimationFrame(frame)
  reset()
  audio.pause()
  music.setAttribute('aria-pressed', 'false')
}

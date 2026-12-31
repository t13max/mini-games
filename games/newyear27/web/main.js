import { gesture, phaseAt, snowArc, planShot } from '../core/party.js'
import { mountSprite, pick } from './sprite.js'

// 每组位置为脚底中心的横纵坐标和高度, 依次为横屏和竖屏.
const PEOPLE = [
  ['tongyao', '童谣', '拍照啦!', 28, 57, 22, 19, 47, 15],
  ['baishuang', '白霜', '下雪啦!', 71, 56, 22, 81, 47, 15],
  ['shoushou', '兽兽', '干杯!', 42, 64, 26, 37, 57, 18],
  ['caimao', '菜猫', '接招!', 58, 63, 25, 63, 56, 17],
  ['afan', '阿凡', '看我的!', 19, 77, 29, 16, 67, 18],
  ['wubao', '雾宝', '起飞啦!', 80, 76, 28, 84, 66, 18],
  ['chaos-cat', '混沌猫', '喵!', 10, 89, 17, 15, 81, 12],
  ['green', '青龙', '暴风雪!', 34, 84, 18, 32, 88, 14],
  ['red', '红龙', '喷火!', 65, 88, 19, 69, 86, 14],
  ['doctor', '熊医生', '满血复活!', 89, 86, 18, 87, 79, 13],
]
const COLORS = ['#ff849a', '#fff695', '#65fff6', '#ffc678', '#dbacff']
const stage = document.querySelector('main')
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const clock = document.querySelector('#clock')
const fire = document.querySelector('#fire')
const count = document.querySelector('#count')
const music = document.querySelector('#music')
const audio = document.querySelector('audio')
mountSprite(clock, 'clock')
mountSprite(fire, 'fire')
const actors = PEOPLE.map(
  ([id, name, , x, y, size, mobile, row, phoneSize], i) => {
    const button = document.createElement('button')
    button.className = 'actor ' + id
    button.style.cssText = `--x:${x}%;--y:${y}%;--mobile:${mobile}%;--row:${row}%;--size:${size};--phone:${phoneSize};--delay:${-i * 0.37}s`
    button.setAttribute('aria-label', name)
    button.innerHTML = '<i></i>'
    mountSprite(button, id)
    document.querySelector('#actors').append(button)
    button.onclick = (e) => {
      if (e.detail === 0) activate(i)
    }
    button.onkeydown = (e) => {
      if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const step = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1
        launch(i, (i + step + actors.length) % actors.length, 500, 2)
      }
    }
    return button
  },
)
let drag,
  frame,
  started,
  storm = 0,
  nextBurst = 0,
  last = performance.now()
const particles = [],
  balls = [],
  timers = new Set()
function later(action, ms) {
  const timer = setTimeout(() => {
    timers.delete(timer)
    action()
  }, ms)
  timers.add(timer)
  return timer
}
function center(element) {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2, radius: width * 0.6 }
}
function cursor(e) {
  return { x: e.clientX, y: e.clientY }
}
function shot() {
  return planShot(drag.aim, drag.i, innerWidth, innerHeight, (point) =>
    actors.indexOf(pick(point)),
  )
}
function actionAt(now) {
  return gesture(drag.distance, now - drag.begin, drag.isTouch)
}
function cancel() {
  if (drag) drag.button?.classList.remove('aim')
  drag = undefined
}
stage.onpointerdown = (e) => {
  if (
    drag ||
    e.button !== 0 ||
    !e.isPrimary ||
    stage.classList.contains('dark')
  )
    return
  const origin = cursor(e)
  const button = pick(origin)
  if (button?.classList.contains('broken')) {
    button.querySelector('img').src = button.querySelector('img').src
    return
  }
  stage.setPointerCapture(e.pointerId)
  drag = {
    button,
    i: actors.indexOf(button),
    id: e.pointerId,
    begin: performance.now(),
    origin,
    aim: origin,
    distance: 0,
    isTouch: e.pointerType === 'touch',
  }
}
function move(e) {
  if (e.pointerId !== drag?.id) return
  drag.aim = cursor(e)
  drag.distance = Math.max(
    drag.distance,
    Math.hypot(drag.origin.x - e.clientX, drag.origin.y - e.clientY),
  )
}
stage.oncontextmenu = (e) => e.preventDefault()
stage.onpointermove = move
stage.onlostpointercapture = stage.onpointercancel = (e) => {
  if (e.pointerId === drag?.id) cancel()
}
stage.onpointerup = (e) => {
  if (e.pointerId !== drag?.id) return
  move(e)
  const { i, button, aim, begin } = drag
  const now = performance.now()
  const action = actionAt(now)
  if (i >= 0) {
    if (action === 'throw') {
      const plan = shot()
      if (plan) launch(i, plan.index, now - begin, 3, plan.to)
    }
    if (action === 'tap') activate(i)
  } else if (action !== 'throw') {
    if (button) button.click()
    else burst(aim)
  }
  cancel()
}
function launch(i, j, charge, remaining, aim) {
  const to = aim ?? center(actors[j])
  balls.push({
    arc: snowArc(center(actors[i]), to, charge),
    to,
    i,
    j,
    remaining,
    start: performance.now(),
  })
}
function react(button, note, isHit = false) {
  clearTimeout(button.timer)
  timers.delete(button.timer)
  button.classList.toggle('hit', isHit)
  button.dataset.note = button.getAttribute('aria-label') + ' · ' + note
  // 外层按钮的 transform 负责场景定位, 反馈动作只作用于内层图案.
  button.firstElementChild.animate(
    [
      { transform: 'rotate(-8deg)' },
      { transform: 'translateY(-16%) rotate(7deg)' },
      { transform: 'none' },
    ],
    { duration: 420 },
  )
  button.timer = later(() => {
    delete button.dataset.note
    button.classList.remove('hit')
  }, 1600)
}
function land({ to, i, j, remaining }) {
  burst(to, 'white', 24, 90)
  if (j < 0) return
  react(actors[j], '哎呀!', true)
  // 限制反击轮数, 避免自动投掷无限持续.
  if (remaining && Math.random() < 0.78)
    later(
      () => launch(j, Math.random() < 0.6 ? i : other(j), 450, remaining - 1),
      480,
    )
}
function other(i) {
  return (i + 1 + Math.floor(Math.random() * 9)) % actors.length
}
function activate(i) {
  const [id, , note] = PEOPLE[i]
  const p = center(actors[i])
  react(actors[i], note)
  switch (id) {
    case 'afan':
      for (let t = 0; t < 16; t++)
        later(
          () =>
            burst(
              { x: p.x + p.radius * 0.5, y: p.y - p.radius * 0.2 },
              '#fff28b',
              14,
              95,
            ),
          t * 90,
        )
      break
    case 'wubao':
      float(p, '🏮', 6)
      break
    case 'shoushou':
      float(p, '🥂', 2)
      break
    case 'caimao':
      launch(i, other(i), 500, 3)
      break
    case 'red':
      burst(p, '#ff752a', 85, 480, true)
      break
    case 'green':
      storm = performance.now() + 5500
      break
    case 'tongyao':
      stage.animate([{ filter: 'brightness(2.6)' }, { filter: 'none' }], 400)
      break
    case 'doctor':
      actors.forEach((a) => {
        a.classList.remove('hit')
        float(center(a), '💗', 1.5)
      })
      break
    case 'chaos-cat':
      for (let n = 0; n < 3; n++) launch(i, other(i), n * 350, 0)
      break
    case 'baishuang':
      burst(p, '#bcfaff', 60, 185)
      break
  }
}
fire.onclick = () => {
  fire.firstChild.animate(
    [{ transform: 'scaleY(1.65)' }, { transform: 'none' }],
    900,
  )
  burst(center(fire), '#ffae39', 80, 260, true)
}
music.onclick = async () => {
  try {
    if (audio.paused) {
      audio.volume = 0.45
      await audio.play()
    } else audio.pause()
    music.setAttribute('aria-pressed', String(!audio.paused))
  } catch (error) {
    music.textContent = '重试'
    console.error(error)
  }
}
clock.onclick = () => {
  if (started !== undefined) return
  cancel()
  started = performance.now()
  clock.disabled = true
  stage.classList.add('dark')
}
function tick(now) {
  if (started === undefined) return
  const phase = String(phaseAt(Math.max(0, now - started)))
  if (!phase) {
    started = undefined
    clock.disabled = false
    stage.className = ''
    count.textContent = ''
    return
  }
  if (count.textContent !== phase) {
    count.textContent = phase
    count.animate(
      [
        { transform: 'translate(-50%,-50%) scale(.55)' },
        { transform: 'translate(-50%,-50%)' },
      ],
      350,
    )
    if (phase === '2027') {
      stage.className = 'party'
      for (let i = 0; i < 140; i++)
        particles.push({
          x: Math.random() * innerWidth,
          y: -Math.random() * 200,
          vx: Math.random() * 100 - 50,
          vy: 70 + Math.random() * 90,
          color: COLORS[i % 5],
          life: 5,
          gravity: 55,
          size: 5,
        })
    }
  }
  if (phase === '2027' && now >= nextBurst) {
    burst({
      x: innerWidth * (0.08 + 0.84 * Math.random()),
      y: innerHeight * (0.06 + 0.44 * Math.random()),
    })
    nextBurst = now + 240
  }
}
function float({ x, y }, symbol, life) {
  particles.push({
    x,
    y,
    vx: 8,
    vy: -innerHeight * 0.12,
    gravity: 0,
    symbol,
    life,
  })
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
function snowball(point, radius) {
  ctx.fillStyle = '#79baf0'
  dot(point, radius + 2)
  ctx.fillStyle = 'white'
  dot(point, radius)
}
function draw(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  tick(now)
  ctx.fillStyle = '#ffffffbb'
  const isStorm = now < storm
  for (let i = 0; i < (isStorm ? 240 : 65); i++) {
    const x = (i * 173.12 + now * (isStorm ? 0.19 : 0.012)) % innerWidth
    const y =
      (i * 109.34 + now * (isStorm ? 0.23 : 0.025) * (1 + (i % 3))) %
      innerHeight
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
    if (p.symbol) {
      ctx.font = '34px sans-serif'
      ctx.fillText(p.symbol, p.x - 17, p.y)
    } else if (p.size) {
      ctx.fillStyle = p.color
      ctx.fillRect(p.x, p.y, p.size, 10 * Math.sin(p.life * 7))
    } else {
      ctx.strokeStyle = p.color
      ctx.lineWidth = 2.6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = 'white'
  if (drag && drag.i >= 0 && actionAt(now) !== 'tap') {
    drag.button.classList.add('aim')
    const from = center(actors[drag.i])
    const charge = now - drag.begin
    const size = 7 + Math.min(1, charge / 900) * 6
    const plan = actionAt(now) === 'throw' ? shot() : undefined
    if (plan) {
      const arc = snowArc(from, plan.to, charge)
      for (let t = 0; t < 1; t += 0.05) dot(arc.point(t), 2.5)
      if (plan.index >= 0) {
        const mark = center(actors[plan.index])
        ctx.beginPath()
        ctx.arc(mark.x, mark.y, mark.radius * 0.8, 0, Math.PI * 2)
        ctx.strokeStyle = '#ffdf63'
        ctx.lineWidth = 3
        ctx.stroke()
      }
    }
    snowball(drag.aim, size)
  }
  for (let i = balls.length - 1; i >= 0; i--) {
    const ball = balls[i]
    const t = (now - ball.start) / ball.arc.duration
    if (t >= 1) {
      balls.splice(i, 1)
      land(ball)
    } else {
      snowball(ball.arc.point(Math.max(0, t)), 10)
    }
  }
  frame = requestAnimationFrame(draw)
}
function resize() {
  cancel()
  balls.length = 0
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
}
window.onpagehide = () => {
  cancel()
  cancelAnimationFrame(frame)
  audio.pause()
  music.setAttribute('aria-pressed', 'false')
  timers.forEach(clearTimeout)
  timers.clear()
  actors.forEach((a) => {
    delete a.dataset.note
    a.classList.remove('hit')
  })
  balls.length = particles.length = 0
}

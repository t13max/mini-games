import { byId, reduced } from './dom.js'
export function heal(actor) {
  floatIcon(actor, '♥')
}
export function ember(actor) {
  floatIcon(actor, '🔥')
}
function floatIcon(actor, icon) {
  if (reduced.matches) return
  const heart = document.createElement('span')
  heart.textContent = icon
  heart.style.cssText =
    'position:absolute;left:45%;top:10%;font-size:32px;color:#ff5882;text-shadow:0 0 8px white'
  actor.el.append(heart)
  heart.animate(
    [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-90px) scale(2)' }],
    1300,
  ).onfinish = () => heart.remove()
}

export function addStars() {
  const sky = byId('sky')
  for (let i = 0; i < 36; i++) {
    const star = document.createElement('i')
    star.textContent = '✦'
    star.style.cssText = `left:${Math.random() * 99}%;top:${Math.random() * 34}%;font-size:${4 + Math.random() * 12}px;animation-delay:-${Math.random() * 5}s`
    sky.append(star)
  }
}
export function fireworks() {
  const sky = byId('sky')
  if (reduced.matches) return
  sky.querySelectorAll('b').forEach((node) => node.remove())
  const colors = ['#ffd77e', '#ff99bd', '#8afaff', '#fffcde', '#e6b1ff']
  colors.forEach((color, k) => {
    for (let i = 0; i < 20; i++) {
      const spark = document.createElement('b')
      const angle = (i * Math.PI) / 10
      const radius = (i % 2 ? 0.12 : 0.19) * Math.min(innerWidth, innerHeight)
      const dx = Math.cos(angle) * radius
      const dy = Math.sin(angle) * radius
      spark.style.cssText = `position:absolute;left:${[16, 83, 35, 68, 50][k]}%;top:${[28, 24, 15, 33, 23][k]}%;width:5px;height:5px;border-radius:50%;background:${color};box-shadow:0 0 5px 1px ${color};opacity:0`
      sky.append(spark)
      spark.animate(
        [
          { opacity: 1, transform: 'translate(0,0)' },
          { opacity: 1, transform: `translate(${dx}px,${dy}px)`, offset: 0.55 },
          {
            opacity: 0,
            transform: `translate(${dx * 1.18}px,${dy * 1.18 + 48}px) scale(.3)`,
          },
        ],
        { duration: 1450, delay: 310 * k, easing: 'ease-out' },
      ).onfinish = () => spark.remove()
    }
  })
}

export function flyStar(marker) {
  const sky = byId('sky')
  const start = marker.getBoundingClientRect()
  const end = byId('stars').getBoundingClientRect()
  marker.remove()
  if (!reduced.matches) {
    const star = document.createElement('span')
    star.textContent = '★'
    star.style.cssText =
      'position:fixed;color:#ffdf57;font-size:32px;text-shadow:0 0 10px orange;left:' +
      start.x +
      'px;top:' +
      start.y +
      'px'
    sky.append(star)
    star.animate(
      [
        { transform: 'scale(1.4)' },
        {
          transform:
            'translate(' +
            (end.x + 20 - start.x) +
            'px,' +
            (end.y - start.y) +
            'px) scale(.6)',
        },
      ],
      650,
    ).onfinish = () => star.remove()
    byId('guide').animate([{ scale: 1.1, color: '#ffdc7b' }, { scale: 1 }], 500)
  }
}

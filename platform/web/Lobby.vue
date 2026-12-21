<script setup>
const modules = import.meta.glob('../../games/*/manifest.js', {
  eager: true,
  import: 'default',
})
const games = Object.values(modules)
  .filter((g) => !g.hidden && g.platforms.includes('web'))
  .sort((a, b) => Number(b.platforms.includes('cli')) - Number(a.platforms.includes('cli')))
const covers = import.meta.glob('../../games/*/web/cover.svg', {
  eager: true,
  import: 'default',
  query: '?url',
})
function played(id) {
  try {
    return Boolean(localStorage.getItem('mini-games:' + id + ':v1'))
  } catch {
    return false
  }
}
</script>
<template>
  <header>
    <strong>✦　T13MAX <em>MINI GAMES</em></strong
    ><a href="https://github.com/t13max/mini-games">GitHub ↗</a>
  </header>
  <main>
    <h1>游戏大厅</h1>
    <article v-for="g in games" :key="g.id">
      <img
        v-if="covers['../../games/' + g.id + '/web/cover.svg']"
        :src="covers['../../games/' + g.id + '/web/cover.svg']"
        alt=""
      />
      <section>
        <small>{{ g.tags.join('　/　') }}</small>
        <h2>{{ g.name }}</h2>
        <p>{{ g.description }}</p>
        <a class="play" :href="g.href ?? './' + g.id + '/'"
          >{{ played(g.id) ? '继续游戏' : '开始游戏' }}　→</a
        >
      </section>
    </article>
    <footer>网页进度保存在当前浏览器中。命令行使用独立的本地存档。</footer>
  </main>
</template>
<style>
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  color: #eff8ff;
  background:
    radial-gradient(ellipse at 80% 20%, #143447, transparent 60%), #081520;
  min-height: 100vh;
  font-family: 'Microsoft YaHei', sans-serif;
}
main,
header {
  width: min(1080px, 90%);
  margin: auto;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 26px 0;
  border-bottom: 1px solid #284656;
  letter-spacing: 1px;
}
em,
small {
  color: #77f4d8;
  font-style: normal;
}
a {
  text-decoration: none;
  color: inherit;
}
h1 {
  font-size: clamp(26px, 4vw, 40px);
  margin: 7vh 0 24px;
}
article {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  background: #102d3d;
  border-radius: 24px;
  border: 1px solid #376077;
  margin-bottom: 26px;
}
img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 72% center;
  z-index: -2;
}
section {
  padding: 6%;
  background: linear-gradient(
    90deg,
    #081827 5%,
    #081827c9 35%,
    transparent 73%
  );
}
h2 {
  font-size: clamp(30px, 4vw, 50px);
  margin: 20px 0 10px;
}
p,
footer {
  color: #c1d6e2;
  line-height: 1.8;
}
footer {
  font-size: 13px;
}
.play {
  display: inline-block;
  padding: 14px 30px;
  margin-top: 18px;
  border-radius: 10px;
  background: #ffcc7d;
  color: #142331;
  font-weight: bold;
}
.play:hover {
  background: #ffdfa6;
}
@media (max-width: 700px) {
  header {
    font-size: 13px;
  }
  img {
    height: 245px;
  }
  section {
    padding: 215px 22px 26px;
    background: linear-gradient(transparent 140px, #102d3d 244px);
  }
  p {
    font-size: 14px;
  }
  .play {
    width: 100%;
    text-align: center;
  }
}
</style>

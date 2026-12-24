<script setup lang="ts">
import HeroCard from '../components/HeroCard.vue'
import type {useFormation} from './useFormation.ts'
const emit = defineEmits<{pick: []}>()
defineProps<{formation: ReturnType<typeof useFormation>}>()
</script>

<template>
  <div class="board">
    <b>战力<span>{{ formation.power }}</span></b>
    <div v-for="(row,r) in [formation.members.slice(0,2),formation.members.slice(2)]" :key="r" class="rank" :aria-label="r ? '后排' : '前排'">
      <small>{{ r ? '后排' : '前排' }}</small>
      <button v-for="(hero,i) in row" :key="i" class="hero-tile" :class="{empty:!hero}" :aria-label="'位置 '+(r*2+i)" :aria-pressed="formation.active===r*2+i"
        :draggable="!!hero" @dragstart="formation.dragged=hero?.id" @dragend="formation.dragged=undefined" @dragover.prevent
        @drop.prevent="formation.dragged && formation.place(formation.dragged,r*2+i)" @click="formation.active=r*2+i; emit('pick')">
        <HeroCard v-if="hero" is-compact :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level"/>
        <span v-else>＋<small>空位</small></span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.board { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; row-gap:14px; text-align:center; background:linear-gradient(#173e39ed,#40694ee8),url('../../cover.svg') center/cover; padding:12px 4px; border:3px solid #694021; border-radius:16px; color:#ffe7aa }
.board>b { grid-column:2; grid-row:1/3; display:grid; gap:5px; padding:8px 5px; border-left:1px solid #ffe7aa66; font-size:13px }
.board>b span { color:#ffda66; font-size:clamp(12px,3.6cqw,16px) }
.rank { display:flex; gap:clamp(10px,3cqw,20px); justify-content:center; position:relative; padding-left:18px; align-items:center }
.rank>small { position:absolute; left:2px; writing-mode:vertical-rl; letter-spacing:3px }
.rank button { flex:0 0 58px; height:58px; padding:0; border:0; border-radius:26% }
.rank :deep(.face) { margin:0 }
.rank button>span:not(.hero) { font-size:24px; display:grid }
.rank button small { font-size:12px }
.rank button.empty { background:#16392e80; box-shadow:inset 0 0 0 1px #ffe3a999; color:#ffe7aa }
.rank button.empty[aria-pressed=true] { outline:3px solid #ffbe42; background:#8d682d }
.rank :deep(img) { pointer-events:none }
@media(max-height:700px),(max-width:380px) {
  .board { padding:4px; font-size:14px }
  .board { padding-block:8px }
  .rank button { flex-basis:48px; height:48px }
  .rank :deep(.portrait) { max-width:48px }
}
</style>

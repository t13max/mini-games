<script setup lang="ts">
import HeroCard from '../components/HeroCard.vue'
import type {useFormation} from './useFormation.ts'
const emit = defineEmits<{picked: []}>()
defineProps<{formation: ReturnType<typeof useFormation>}>()
</script>

<template>
  <h2>可选英雄</h2>
  <div class="hero-grid" role="region" aria-label="可选英雄" tabindex="0">
    <button v-for="{hero,owner,isOccupied} in formation.choices" :key="hero.id" class="hero-tile" :aria-label="'上阵角色 '+hero.id"
      :class="{occupied:!!owner}" :disabled="isOccupied"
      @click="formation.selectHero(hero.id); emit('picked')">
      <HeroCard is-compact :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level">
        <span v-if="owner" class="team">第 {{ owner }} 队</span>
      </HeroCard>
    </button>
  </div>
</template>

<style scoped>
h2 { display:flex; align-items:center; gap:10px; font-size:15px; margin:16px 0 6px; color:#754222 }
h2::before,h2::after { content:''; flex:1; height:1px; background:#ba824d88 }
.hero-grid { flex:1; min-height:0; max-height:none; overflow-y:auto; overscroll-behavior:contain; align-content:start; grid-template-columns:repeat(auto-fill,minmax(66px,1fr)); gap:8px 2px; margin:0 }
@media(max-height:700px) {
  h2 { margin:5px 0 2px }
}
.hero-grid button.occupied { position:relative }
.occupied :deep(.face) { filter:grayscale(1) brightness(.78) }
.team { position:absolute; top:1px; right:0; font-size:11px; padding:2px 4px; border-radius:5px; background:#613a21; color:#ffe48b }
</style>

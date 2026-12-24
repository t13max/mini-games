<script setup lang="ts">
import HeroCard from '../components/HeroCard.vue'
import type {useFormation} from './useFormation.ts'
defineProps<{formation: ReturnType<typeof useFormation>}>()
</script>

<template>
  <h2>可选英雄</h2>
  <div class="hero-grid">
    <button v-for="{hero,owner,isOccupied} in formation.choices" :key="hero.id" class="hero-tile" :aria-label="'上阵角色 '+hero.id"
      :class="{occupied:!!owner}" :disabled="isOccupied"
      @click="formation.selectHero(hero.id)">
      <HeroCard is-compact :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level">
        <span>{{ owner ? '第 '+owner+' 队' : '可上阵' }}</span>
      </HeroCard>
    </button>
  </div>
</template>

<style scoped>
h2 { display:flex; align-items:center; gap:10px; font-size:15px; margin:16px 0 6px; color:#754222 }
h2::before,h2::after { content:''; flex:1; height:1px; background:#ba824d88 }
.hero-grid { grid-template-columns:repeat(auto-fill,minmax(66px,1fr)); gap:8px 2px; margin:0; max-height:none }
.hero-grid button.occupied { filter:grayscale(1); opacity:.65 }
</style>

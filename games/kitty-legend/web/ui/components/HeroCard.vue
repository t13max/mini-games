<script setup lang="ts">
import UnitPortrait from './UnitPortrait.vue'
defineProps<{
    id: number
    name: string
    star: number
    level?: number
    isCompact?: boolean
    size?: number
    canSwitch?: boolean
    isGuided?: boolean
    isLevelShort?: boolean
    isStarShort?: boolean
}>()
</script>
<template>
  <span class="hero" :title="isCompact ? undefined : name" :aria-label="isCompact ? name : undefined" :class="'rank-' + star">
    <span class="face" :class="{mini:size!==undefined && size<=46}">
      <UnitPortrait :id="id" :size="size ?? 58"/>
      <small :class="{short:isStarShort}">{{ star }}★</small>
      <small v-if="level" class="level" :class="{short:isLevelShort}">Lv.{{ level }}</small>
      <span v-if="canSwitch" class="swap" :class="{guided:isGuided}" aria-hidden="true">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 7h14l-4-4M17 13H3l4 4"/>
        </svg>
      </span>
    </span>
    <b v-if="!isCompact">{{ name.split('·')[0] }}</b>
    <slot/>
  </span>
</template>
<style scoped>
.hero { --tone:#437162; display:flex; flex-direction:column; align-items:center; gap:4px; font-size:13px; line-height:1.3; overflow-wrap:anywhere; color:#4c2819; text-shadow:none }
.hero :deep(.portrait) { border-color:var(--tone); box-shadow:0 0 0 2px var(--tone),0 3px 5px #49251055 }
.rank-3 { --tone:#1d639f }
.rank-4 { --tone:#8744a4 }
.rank-5,.rank-6 { --tone:#ac5410 }
.face { position:relative; display:flex; margin-bottom:3px }
small { position:absolute; top:3px; left:5px; font:bold 11px/15px Arial,sans-serif; border-radius:5px; padding:0 2px; color:#ffdb60; background:#291907ed; white-space:nowrap }
.level { left:auto; right:5px; top:auto; bottom:3px; color:white; background:#18322ef2 }
.mini small { top:1px; left:2px; font-size:10px; line-height:13px }
.mini .level { top:auto; left:auto; right:2px; bottom:1px }
small.short { color:#fff; background:#b2251a }
.swap { position:absolute; top:-5px; right:-5px; display:grid; place-items:center; width:24px; height:24px; border:2px solid #fff3bd; border-radius:50%; color:#5c3410; background:linear-gradient(#fff19a,#f4a628); box-shadow:0 0 0 1px #864613,0 2px 4px #48270666 }
.swap svg { width:17px; height:17px }
.hero:has(.swap) { transition:transform .12s }
.hero:has(.swap):active { transform:scale(.95) }
.hero:hover .swap { filter:brightness(1.12) }
@media (prefers-reduced-motion:no-preference) {
  .guided { animation:nudge .52s ease-in-out .35s 2 }
  @keyframes nudge { 50% { transform:translateY(-4px) } }
}
</style>

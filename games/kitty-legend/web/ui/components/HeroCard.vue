<script setup lang="ts">
import UnitPortrait from './UnitPortrait.vue'
defineProps<{id: number; name: string; star: number; level?: number; isCompact?: boolean}>()
</script>
<template>
  <span class="hero" :title="name" :class="'rank-' + star">
    <span class="face"><UnitPortrait :id="id" :size="58"/><small>{{ star }}★</small><small v-if="level" class="level">Lv.{{ level }}</small></span>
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
.level { left:50%; top:auto; bottom:3px; transform:translateX(-50%); color:white; background:#18322ef2 }
</style>

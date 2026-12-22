<script setup lang="ts">
import UnitPortrait from './UnitPortrait.vue'
defineProps<{id: number; name: string; star: number; level?: number}>()
</script>
<template>
  <span class="hero" :title="name" :class="'rank-' + star">
    <UnitPortrait :id="id" :size="46"/>
    <b>{{ name.split('·')[0] }}</b>
    <small>{{ star }}★ <template v-if="level">Lv.{{ level }}</template></small>
    <slot/>
  </span>
</template>
<style scoped>
.hero { --tone:#437162; display:flex; flex-direction:column; align-items:center; gap:4px; font-size:13px; line-height:1.3; overflow-wrap:anywhere; color:#4c2819; text-shadow:none }
.hero :deep(.portrait) { border-color:var(--tone); box-shadow:0 0 0 2px var(--tone),0 3px 5px #49251055 }
.rank-3 { --tone:#1d639f }
.rank-4 { --tone:#8744a4 }
.rank-5,.rank-6 { --tone:#ac5410 }
small { color:var(--tone); font-size:12px; font-weight:bold }
</style>

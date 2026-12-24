<script setup lang="ts">
import ItemIcon from './ItemIcon.vue'
import {formatAmount} from './formatAmount.ts'

defineProps<{
    id?: number
    kind?: 'items' | 'equipment' | 'accessories'
    count?: number
    level?: number
    isWorn?: boolean
}>()
</script>

<template>
  <span class="item-card" :class="{vacant:id===undefined}">
    <ItemIcon v-if="id!==undefined" :id="id" :kind="kind" :size="50"/>
    <slot v-else/>
    <small v-if="isWorn" class="worn" title="已穿戴" aria-label="已穿戴">E</small>
    <small v-if="level!==undefined">+{{ level }}</small>
    <small v-else-if="count!==undefined">{{ formatAmount(count) }}</small>
  </span>
</template>

<style scoped>
.item-card { display:inline-grid; place-items:center; position:relative; width:100%; aspect-ratio:1; vertical-align:middle; border:2px solid #90582c; border-radius:22%; background:radial-gradient(#fff8d9,#ebbe70); box-shadow:inset 0 2px #fff4bd,0 2px 2px #572c1644 }
.item-card.vacant { background:#dfc28d; box-shadow:inset 0 2px 4px #71462155 }
.item-card :deep(img) { width:86%; height:86%; margin:0 }
small { position:absolute; bottom:2px; right:2px; padding:0 4px; background:#402715ed; color:#fff6ce; border-radius:5px; font:bold 11px/15px Arial,sans-serif }
.worn { top:2px; left:2px; bottom:auto; right:auto; background:#216043; color:white }
</style>

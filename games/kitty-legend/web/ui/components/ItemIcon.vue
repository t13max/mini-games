<script setup lang="ts">
import {computed} from 'vue'
const props = defineProps<{id: number; size?: number; kind?: 'items' | 'equipment' | 'accessories'}>()
const icons = import.meta.glob<string>('../../../assets/{items,equipment,accessories}/*.png', {
    query: '?url&no-inline',
    import: 'default',
    eager: true
})
const src = computed(() => icons[`../../../assets/${props.kind ?? 'items'}/${props.id}.png`])
</script>
<template>
  <img v-if="src" :src="src" alt="" :width="size ?? 23" :height="size ?? 23" decoding="async">
</template>
<style scoped>
img { flex:none; vertical-align:middle; object-fit:contain; margin-right:4px; filter:drop-shadow(0 1px 1px #3b1c1644) }
</style>

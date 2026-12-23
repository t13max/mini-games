<script setup lang="ts">
import {useIcon} from './useIcon.ts'
const props = defineProps<{id: number; size?: number; kind?: 'items' | 'equipment' | 'accessories'}>()
const src = useIcon(() => (props.kind ?? 'items') + '/' + props.id)
</script>
<template>
  <img v-if="src" :src="src" alt="" :width="size ?? 23" :height="size ?? 23" decoding="auto">
</template>
<style scoped>
img { flex:none; vertical-align:middle; object-fit:contain; margin-right:4px; filter:drop-shadow(0 1px 1px #3b1c1644) }
</style>

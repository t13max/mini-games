<script setup lang="ts">
import {useIcon} from './useIcon.ts'

const props = defineProps<{id: number; size?: number}>()
const src = useIcon(() => 'skills' + '/' + props.id)
</script>

<template>
  <img v-if="src" class="skill-icon" :width="size ?? 50" :height="size ?? 50" :src="src" alt="" decoding="auto">
</template>

<style scoped>
.skill-icon { display:block; flex:none; border-radius:15%; background:#56352b; box-shadow:0 0 0 2px #efbc60,0 2px 4px #52260980 }
</style>

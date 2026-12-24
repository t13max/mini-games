<script setup lang="ts">
defineProps<{count: number}>()
const team = defineModel<number>({required: true})
</script>

<template>
  <div v-if="count>1" class="teams" role="group" aria-label="队伍">
    <button v-for="index in count" :key="index" :aria-label="'第 '+index+' 队'" :aria-pressed="team===index" :class="{gold:team===index}" @click="team=index">{{ index }}</button>
  </div>
</template>

<style scoped>
.teams { display:flex; gap:3px }
.teams button { flex:none; width:clamp(30px,8cqw,38px); height:36px; font-size:15px; padding:0 }
</style>

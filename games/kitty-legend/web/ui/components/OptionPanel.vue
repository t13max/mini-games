<script setup lang="ts">
import {ref} from 'vue'
import ChoicePanel from './ChoicePanel.vue'
defineProps<{title: string; options: {id: number; name: string}[]; disabled?: boolean}>()
const model = defineModel<number>()
const isOpen = ref(false)
</script>
<template>
  <button class="trigger" :aria-label="title" :disabled="disabled" aria-haspopup="dialog" @click="isOpen=true">{{ options.find(row=>row.id===model)?.name }} ›</button>
  <ChoicePanel v-if="isOpen" :title="title" @close="isOpen=false">
    <div class="options">
      <button v-for="row in options" :key="row.id" :aria-pressed="row.id===model" @click="model=row.id;isOpen=false">{{ row.name }}</button>
    </div>
  </ChoicePanel>
</template>
<style scoped>
.trigger { width:100%; padding:9px; font-size:14px }
.options { display:grid; grid-template-columns:repeat(auto-fit,minmax(118px,1fr)); gap:7px }
.options button { padding:12px 3px; font-size:14px }
</style>

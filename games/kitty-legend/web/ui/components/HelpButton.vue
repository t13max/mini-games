<script setup lang="ts">
import {ref} from 'vue'
import ChoicePanel from './ChoicePanel.vue'
defineProps<{title: string; text: string}>()
const isOpen = ref(false)
</script>
<template>
  <button class="help" :aria-label="title" aria-haspopup="dialog" @click="isOpen=true">?</button>
  <ChoicePanel v-if="isOpen" :title="title" @close="isOpen=false">
    <p>{{ text }}</p>
  </ChoicePanel>
</template>
<style scoped>
button.help { display:grid; place-items:center; align-self:center; margin-left:auto; line-height:1; text-shadow:none; flex:none; width:30px; height:30px; border-radius:50%; padding:0; font-size:17px }
p { white-space:pre-line; line-height:1.7; font-size:15px }
</style>

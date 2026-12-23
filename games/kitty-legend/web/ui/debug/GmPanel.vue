<script setup lang="ts">
import {ref} from 'vue'
defineProps<{busy: boolean; output: string; isExpanded?: boolean}>()
const emit = defineEmits<{execute: [command: string]}>()
const gmCommand = ref('help')
</script>
<template>
        <details class="gm" :open="isExpanded">
          <summary>GM 命令</summary>
          <p>命令会直接修改当前存档。输入 help 查看用法。</p>
          <form @submit.prevent="emit('execute',gmCommand.trim())">
            <input v-model="gmCommand" aria-label="GM 指令" :disabled="busy" autocomplete="off">
            <button :disabled="busy || !gmCommand.trim()">执行</button>
          </form>
          <pre v-if="output" aria-live="polite">{{ output }}</pre>
        </details>
</template>
<style scoped>
.gm { margin-top:16px }
.gm summary { cursor:pointer; font-weight:700 }
.gm pre { white-space:pre-wrap; overflow-wrap:anywhere; max-height:14em; overflow:auto; font-size:13px }
button { flex:none; padding:9px 14px }
button:disabled { opacity:.5; cursor:default }
input,select { min-width:0; width:100%; border:2px solid #bc8b52; color:inherit; padding:10px; border-radius:9px; background:#fff9e6; font:inherit }
form { margin-bottom:14px }
p { font-size:15px }
form { display:flex; gap:10px; align-items:center }
</style>

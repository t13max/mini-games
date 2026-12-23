<script setup lang="ts">
import {onUnmounted, ref, watch} from 'vue'
const props = defineProps<{message?: string; notice?: string; info?: string; isSingleLine?: boolean}>()
const tips = ref<{id: number; text: string; kind: string}[]>([])
const timers = new Set<number>()
let sequence = 0
function push(text: string | undefined, kind: string) {
    if (!text) return
    const id = sequence++
    tips.value.push({id, text, kind})
    const timer = window.setTimeout(() => {
        tips.value = tips.value.filter(row => row.id !== id)
        timers.delete(timer)
    }, 2800)
    timers.add(timer)
}
watch(
    () => props.message,
    text => push(text, 'error'),
    {immediate: true}
)
watch(
    () => props.notice,
    text => push(text, 'success'),
    {immediate: true}
)
watch(
    () => props.info,
    text => push(text, 'info'),
    {immediate: true}
)
onUnmounted(() => timers.forEach(timer => window.clearTimeout(timer)))
</script>
<template>
  <TransitionGroup name="tip" tag="div" class="tips" :class="{single:isSingleLine}" aria-live="polite">
    <div v-for="row in tips" :key="row.id" :class="row.kind" :role="row.kind === 'error' ? 'alert' : 'status'">{{ row.text }}</div>
  </TransitionGroup>
</template>
<style scoped>
.tips { position:fixed; z-index:100; top:10svh; left:50%; translate:-50% 0; width:min(90vw,440px); display:grid; justify-items:center; gap:7px; pointer-events:none }
.tips div { color:#fff8da; border:1px solid #ffdfa0; font:bold 15px/1.5 "Microsoft YaHei",sans-serif; padding:9px 19px; border-radius:16px; box-shadow:0 5px 14px #341b1055; overflow-wrap:anywhere; text-align:center }
.single { width:96vw; grid-template-columns:minmax(0,1fr) }
.single div { white-space:nowrap; max-width:100%; overflow:hidden; text-overflow:ellipsis; font-size:clamp(12px,3.3vw,15px) }
.success { background:#245c41f5 }
.error { background:#8c2b20f5 }
.info { background:#88601bf5 }
.tip-enter-active,.tip-leave-active { transition:opacity .22s,transform .22s }
.tip-enter-from,.tip-leave-to { opacity:0; transform:translateY(-14px) }
</style>

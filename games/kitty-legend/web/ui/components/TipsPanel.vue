<script setup lang="ts">
import {onUnmounted, ref, watch, onMounted} from 'vue'
import {shouldCopyFailure, type FailureMessage} from './failureMessage.ts'
import ChoicePanel from './ChoicePanel.vue'
const failure = ref('')
const layer = ref<HTMLElement>()
let isActive = false
async function closeErrorAsync() {
    const text = failure.value
    failure.value = ''
    try {
        await navigator.clipboard.writeText(text)
        if (isActive) push('已复制', 'success')
    } catch {
        if (isActive) push('复制失败, 请检查剪贴板权限', 'error')
    }
}
const props = defineProps<{message?: FailureMessage; notice?: string; info?: string; isSingleLine?: boolean}>()
const tips = ref<{id: number; text: string; kind: string}[]>([])
const timers = new Set<number>()
let sequence = 0
function push(text: string | undefined, kind: string) {
    if (!text) return
    const id = sequence++
    layer.value?.showPopover()
    tips.value.push({id, text, kind})
    const timer = window.setTimeout(() => {
        tips.value = tips.value.filter(row => row.id !== id)
        timers.delete(timer)
        if (!tips.value.length) layer.value?.hidePopover()
    }, 2800)
    timers.add(timer)
}
watch(
    () => props.message,
    message => {
        const text = typeof message === 'string' ? message : message?.message
        failure.value = message && shouldCopyFailure(message) ? text! : ''
        if (!failure.value) push(text, 'info')
    },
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
onMounted(() => {
    isActive = true
    if (tips.value.length) layer.value!.showPopover()
})
onUnmounted(() => {
    isActive = false
    timers.forEach(timer => window.clearTimeout(timer))
})
</script>
<template>
  <ChoicePanel v-if="failure" title="操作失败" requires-close @close="closeErrorAsync">
    <div role="alert" class="failure">{{ failure }}</div>
    <small>关闭时自动复制错误信息</small>
  </ChoicePanel>
  <div ref="layer" popover="manual" class="layer">
  <TransitionGroup name="tip" tag="div" class="tips" :class="{single:isSingleLine}" aria-live="polite">
    <div v-for="row in tips" :key="row.id" :class="row.kind" :role="row.kind === 'error' ? 'alert' : 'status'">{{ row.text }}</div>
  </TransitionGroup>
  </div>
</template>
<style scoped>
.failure { white-space:pre-wrap; overflow-wrap:anywhere; user-select:text; color:#912d16; margin:10px 0 }
.layer { background:none; border:0; padding:0; overflow:visible; pointer-events:none }
.tips { position:fixed; z-index:100; top:10svh; left:50%; translate:-50% 0; width:min(90cqw,440px); display:grid; justify-items:center; gap:7px; pointer-events:none }
.tips div { color:#fff8da; border:1px solid #ffdfa0; font:bold 15px/1.5 "Microsoft YaHei",sans-serif; padding:9px 19px; border-radius:16px; box-shadow:0 5px 14px #341b1055; overflow-wrap:anywhere; text-align:center }
.single { width:96cqw; grid-template-columns:minmax(0,1fr) }
.single div { white-space:nowrap; max-width:100%; overflow:hidden; text-overflow:ellipsis; font-size:clamp(12px,3.3cqw,15px) }
.success { background:#245c41f5 }
.error { background:#8c2b20f5 }
.info { background:#88601bf5 }
.tip-enter-active,.tip-leave-active { transition:opacity .22s,transform .22s }
.tip-enter-from,.tip-leave-to { opacity:0; transform:translateY(-14px) }
</style>

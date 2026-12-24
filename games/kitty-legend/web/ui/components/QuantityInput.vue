<script setup lang="ts">
import {onUnmounted, watch} from 'vue'

const value = defineModel<number>({required: true})
const props = defineProps<{label: string; min: number; max: number; isDisabled?: boolean; allLabel?: string}>()
let timer: number | undefined
let hasRepeated = false
function stop() {
    window.clearTimeout(timer)
    timer = undefined
}
function shift(step: number) {
    value.value = Math.min(
        props.max,
        Math.max(props.min, (Number.isInteger(value.value) ? value.value : props.min) + step)
    )
}
function hold(event: PointerEvent, step: number) {
    if (!event.isPrimary || event.button !== 0) return
    stop()
    hasRepeated = false
    const button = event.currentTarget as HTMLButtonElement
    button.setPointerCapture(event.pointerId)
    function repeat() {
        if (button.matches(':disabled') || !button.hasPointerCapture(event.pointerId)) return
        hasRepeated = true
        shift(step)
        timer = window.setTimeout(repeat, 90)
    }
    timer = window.setTimeout(repeat, 400)
}
function click(event: MouseEvent, step: number) {
    if (!hasRepeated || event.detail === 0) shift(step)
    hasRepeated = false
}
function normalize() {
    if (props.max < props.min) value.value = props.min
    else shift(0)
}
watch(
    () => [props.min, props.max, props.isDisabled],
    () => {
        stop()
        normalize()
    },
    {immediate: true}
)
onUnmounted(stop)
</script>

<template>
  <div class="quantity" role="group" :aria-label="label+'选择'" @pointerup="stop" @pointercancel="stop" @lostpointercapture="stop" @contextmenu.prevent>
    <button type="button" :aria-label="'减少'+label" :disabled="isDisabled||value<=min||max<min" @pointerdown="hold($event,-1)" @click="click($event,-1)">−</button>
    <input v-model.number="value" :aria-label="label" type="number" inputmode="numeric" :min="min" :max="max" :disabled="isDisabled||max<min" @change="normalize" @keydown.enter.prevent="normalize">
    <button type="button" :aria-label="'增加'+label" :disabled="isDisabled||value>=max" @pointerdown="hold($event,1)" @click="click($event,1)">+</button>
    <button type="button" :aria-label="(allLabel??'最大')+label" :disabled="isDisabled||max<min||value===max" @click="value=max">{{ allLabel??'最大' }}</button>
  </div>
</template>

<style scoped>
.quantity { display:inline-grid; grid-template-columns:30px 36px 30px 40px; gap:2px; vertical-align:middle }
.quantity button,.quantity input { min-width:0; height:34px; padding:0; text-align:center; font-size:16px; border-radius:8px }
.quantity button { touch-action:none; user-select:none; -webkit-touch-callout:none }
.quantity button:last-child { font-size:12px }
.quantity input { width:100%; color:#532d18; background:#fff9e6; border:1px solid #bc8b52; appearance:textfield }
input::-webkit-inner-spin-button,input::-webkit-outer-spin-button { appearance:none }
@media(max-width:359px){.quantity { grid-template-columns:27px 30px 27px 34px; gap:1px }}
</style>

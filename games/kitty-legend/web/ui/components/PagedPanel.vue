<script setup lang="ts" generic="T">
import {computed, ref} from 'vue'

const props = defineProps<{items: readonly T[]; size: number; initialIndex?: number}>()
const emit = defineEmits<{turn: [first: T]}>()
const page = ref(1 + Math.floor((props.initialIndex ?? 0) / props.size))
const total = computed(() => Math.ceil(props.items.length / props.size))
const current = computed(() => Math.max(1, Math.min(page.value, total.value)))
const rows = computed(() => props.items.slice((current.value - 1) * props.size, current.value * props.size))
function turn(next: number) {
    page.value = next
    emit('turn', rows.value[0]!)
}
</script>

<template>
  <slot :rows="rows"/>
  <div v-if="total>1" class="pager">
    <button :disabled="current===1" @click="turn(current-1)">上一页</button>
    <span>{{ current }} / {{ total }}</span>
    <button :disabled="current===total" @click="turn(current+1)">下一页</button>
  </div>
</template>

<style scoped>
.pager { display:flex; align-items:center; justify-content:center; gap:14px; margin:6px auto; font-size:13px }
.pager button { flex:none; padding:6px 12px; font-size:13px }
</style>

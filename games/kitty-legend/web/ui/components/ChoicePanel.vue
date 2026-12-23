<script setup lang="ts">
import {onMounted, ref} from 'vue'
defineProps<{title: string; requiresClose?: boolean}>()
defineEmits<{close: []}>()
const panel = ref<HTMLDialogElement>()
onMounted(() => panel.value!.showModal())
</script>
<template>
  <dialog ref="panel" :aria-label="title" @close="$emit('close')" @cancel="requiresClose && $event.preventDefault()" @click.self="!requiresClose && panel?.close()">
    <div class="sheet">
      <div class="caption"><strong>{{ title }}</strong><slot name="actions"/><button @click="panel?.close()">关闭</button></div>
      <slot/>
    </div>
  </dialog>
</template>
<style scoped>
dialog { width:min(94vw,530px); padding:0; border:4px solid #794322; border-radius:18px; background:#ffedc4; color:#522e19; box-shadow:0 14px 48px #100a0780 }
dialog::backdrop { background:#102421bf }
.sheet { padding:0 12px 14px; max-height:82svh; overflow:auto; overscroll-behavior:contain }
.caption { position:sticky; top:0; z-index:1; display:flex; align-items:center; gap:6px; padding:10px 0; background:#ffedc4; border-bottom:1px solid #cd9e60; margin-bottom:10px }
.caption strong { margin-right:auto }
.caption button { flex:none; font-size:13px; padding:7px 12px }
</style>

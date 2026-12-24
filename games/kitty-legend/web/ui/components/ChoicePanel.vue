<script setup lang="ts">
import {onMounted, ref} from 'vue'
defineProps<{title: string; requiresClose?: boolean}>()
defineEmits<{close: []}>()
const panel = ref<HTMLDialogElement>()
onMounted(() => panel.value!.showModal())
</script>
<template>
  <dialog ref="panel" :aria-label="title" @close="$emit('close')" @cancel="requiresClose && $event.preventDefault()" @click.self="!requiresClose && panel?.close()">
    <div class="caption"><strong>{{ title }}</strong><slot name="actions"/><button @click="panel?.close()">关闭</button></div>
    <div class="sheet">
      <slot/>
    </div>
  </dialog>
</template>
<style scoped>
dialog[open] { display:flex; flex-direction:column; max-height:82svh; overflow:hidden }
dialog { width:min(94cqw,530px); padding:0; border:4px solid #794322; border-radius:18px; background:#ffedc4; color:#522e19; box-shadow:0 14px 48px #100a0780 }
dialog::backdrop { background:#102421bf }
.sheet { padding:10px 12px 14px; min-height:0; overflow:auto; overscroll-behavior:contain }
.caption { display:flex; align-items:center; gap:6px; padding:9px 12px; background:linear-gradient(#925333,#63321d); color:#ffedbf; border-bottom:3px solid #d79a49 }
.caption strong { margin-right:auto }
.caption button { flex:none; font-size:13px; padding:7px 12px }
</style>

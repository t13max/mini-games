<script setup lang="ts">
import TipsPanel from '../components/TipsPanel.vue'
import {onMounted, ref} from 'vue'
import {enabled, content, changeModsAsync, hasInstalled} from '../../mod/ModStorage.ts'

const emit = defineEmits<{close: []; applied: []}>()
const panel = ref<HTMLDialogElement>()
const files = ref<File[]>([])
const error = ref('')
const busy = ref(false)

function choose(event: Event) {
    files.value = Array.from((event.target as HTMLInputElement).files ?? []).sort((a, b) =>
        a.name < b.name ? -1 : a.name > b.name ? 1 : 0
    )
    error.value = ''
}
async function applyAsync(mode: 'install' | 'enable' | 'disable') {
    busy.value = true
    error.value = ''
    try {
        await changeModsAsync(mode, files.value)
        emit('applied')
        panel.value?.close()
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '加载失败'
    } finally {
        busy.value = false
    }
}
onMounted(() => panel.value?.showModal())
</script>

<template>
  <dialog ref="panel" @close="emit('close')" @cancel="busy && $event.preventDefault()" aria-label="内容扩展">
    <div class="title"><b>内容扩展</b><button :disabled="busy" aria-label="关闭" @click="panel?.close()">×</button></div>
    <p v-if="!content">{{ enabled ? '上次的扩展未能恢复，可切回原版。' : '当前使用原版配置。' }}</p>
    <ol v-else>
      <li v-for="mod in content.mods" :key="mod.id">{{ mod.name }}　{{ mod.version }}</li>
    </ol>
    <button v-if="enabled || hasInstalled" :disabled="busy" @click="applyAsync(enabled ? 'disable' : 'enable')">
      {{ enabled ? '切回原版' : '启用已安装的 Mod' }}
    </button>
    <hr>
    <p>选择 ZIP 包, 根目录放 mod.json, 配置表放在 tables 目录. 导入后替换当前组合, 原版存档单独保留.</p>
    <p><strong>只安装可信来源的 Mod.</strong> TS 或 JS 入口会在游戏页面运行, 可读写本站存档并访问网络. 启用后下次启动会自动加载.</p>
    <input type="file" accept=".zip" multiple aria-label="选择 ZIP" :disabled="busy" @change="choose">
    <TipsPanel :message="error"/>
    <button :disabled="busy || !files.length" @click="applyAsync('install')">{{ busy ? '处理中…' : '导入并启用' }}</button>
  </dialog>
</template>
<style scoped>
dialog { width:min(420px,94cqw); padding:22px; color:#502b19; background:linear-gradient(#fff4cf,#f6d9a2); border:6px solid #703c21; border-radius:20px; box-shadow:inset 0 0 0 3px #df9f45; overflow-wrap:anywhere }
dialog::backdrop { background:#13211dcc }
.title { display:flex; align-items:center; justify-content:space-between; font-size:22px }
button { flex:none; padding:8px 12px }
button:disabled { opacity:.55; cursor:default }
a { color:#763813; font-weight:700 }
input { width:100%; margin-bottom:16px }
hr { margin-top:20px; border:1px solid #bc8b52 }
p,li { font-size:15px; line-height:1.7 }
</style>

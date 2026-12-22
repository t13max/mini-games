<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {preferences, settings} from '../../settings/SettingsState.ts'
import {installTexturesAsync, texturePacks} from '../../texture/TextureStorage.ts'

defineEmits<{close: []}>()
const panel = ref<HTMLDialogElement>()
const error = ref('')
const busy = ref(false)
const available = ref(texturePacks.availablePacks.map(pack => pack.name))
const controls = [
    {
        key: 'renderScale',
        name: '渲染比例',
        min: 0.3,
        max: 1,
        step: 0.05,
        set: (v: number) => settings.setRenderScale(v)
    },
    {
        key: 'mouseSensitivity',
        name: '旋转灵敏度',
        min: 0.1,
        max: 10,
        step: 0.1,
        set: (v: number) => settings.setMouseSensitivity(v)
    },
    {key: 'masterVolume', name: '主音量', min: 0, max: 1, step: 0.05, set: (v: number) => settings.setMasterVolume(v)},
    {key: 'sfxVolume', name: '战斗音效', min: 0, max: 1, step: 0.05, set: (v: number) => settings.setSfxVolume(v)}
] as const

function update(apply: () => void) {
    error.value = ''
    try {
        apply()
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '无法保存设置'
    }
}

async function installAsync(files: File[]) {
    busy.value = true
    error.value = ''
    try {
        await installTexturesAsync(files)
        available.value = texturePacks.availablePacks.map(pack => pack.name)
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '无法导入材质包'
    } finally {
        busy.value = false
    }
}

function choose(event: Event) {
    const input = event.target as HTMLInputElement
    const files = Array.from(input.files ?? [])
    input.value = ''
    if (files.length) void installAsync(files)
}

onMounted(() => panel.value?.showModal())
</script>

<template>
  <dialog ref="panel" aria-label="游戏设置" @close="$emit('close')" @cancel="busy && $event.preventDefault()">
    <div class="title"><strong>游戏设置</strong><button :disabled="busy" aria-label="关闭设置" @click="panel?.close()">×</button></div>
    <label v-for="c in controls" :key="c.key">
      {{ c.name }}
      <input type="range" :min="c.min" :max="c.max" :step="c.step" :value="preferences[c.key]" :aria-label="c.name"
        @input="update(() => c.set(($event.target as HTMLInputElement).valueAsNumber))">
      <output>{{ c.key === 'mouseSensitivity' ? preferences[c.key].toFixed(1) : Math.round(preferences[c.key]*100)+'%' }}</output>
    </label>
    <label>目标帧率
      <select aria-label="目标帧率" :value="preferences.targetFrameRate" @change="update(() => settings.setTargetFrameRate(Number(($event.target as HTMLSelectElement).value)))">
        <option v-for="fps in [30,60,90,120]" :key="fps" :value="fps">{{ fps }} FPS</option>
      </select>
    </label>
    <label>显示帧率<input type="checkbox" :checked="preferences.showFps" @change="update(() => settings.setShowFps(!preferences.showFps))"></label>
    <hr>
    <strong>材质包</strong>
    <p>{{ available.length ? available.join(' · ') : '使用内置材质' }}</p>
    <p>ZIP 根目录放 pack.json，界面和道具 PNG 放在 textures/ui 和 textures/item。重新导入会替换当前组合。</p>
    <input type="file" accept=".zip" multiple aria-label="导入材质包" :disabled="busy" @change="choose">
    <p role="alert" v-if="error">{{ error }}</p>
    <div class="actions">
      <button v-if="available.length" :disabled="busy" @click="installAsync([])">移除材质包</button>
      <button :disabled="busy" @click="update(() => settings.reset())">重置设置</button>
    </div>
  </dialog>
</template>

<style scoped>
dialog {width:min(450px,94vw); max-height:90svh; padding:20px; color:#502b19; background:linear-gradient(#fff4cf,#f6d9a2); border:6px solid #703c21; border-radius:20px; box-shadow:inset 0 0 0 3px #df9f45; overflow-wrap:anywhere}
dialog::backdrop {background:#13211dcc}
.title,.actions {display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:22px}
.actions {justify-content:flex-end; margin-top:16px}
label {display:grid; grid-template-columns:6em minmax(0,1fr) 3em; gap:8px; align-items:center; margin:14px 0}
input,select {accent-color:#945031; max-width:100%; min-width:0}
input[type=checkbox]{justify-self:start; width:21px; height:21px}
output {text-align:right; font-variant-numeric:tabular-nums}
p {font-size:14px; line-height:1.5}
button {flex:none; padding:7px 12px; font-size:15px}
[role=alert]{color:#9b2618}
</style>

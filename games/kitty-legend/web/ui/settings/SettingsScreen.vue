<script setup lang="ts">
import {SETTING_RULES} from '../../../gameplay/settings/SettingsManager.ts'
import TipsPanel from '../components/TipsPanel.vue'
import {onMounted, onUnmounted, ref} from 'vue'
import {isMonochrome, preferences, resetSettings, settings, toggleMonochrome} from '../../settings/SettingsState.ts'

defineEmits<{close: []}>()
const panel = ref<HTMLDialogElement>()
const error = ref('')
const canFullscreen = document.fullscreenEnabled
const isFullscreen = ref(Boolean(document.fullscreenElement))
const isSwitchingFullscreen = ref(false)
const controls = [
    {key: 'renderScale', name: '渲染比例', step: 0.05},
    {key: 'mouseSensitivity', name: '旋转灵敏度', step: 0.1},
    {key: 'masterVolume', name: '主音量', step: 0.05},
    {key: 'musicVolume', name: '背景音乐', step: 0.05},
    {key: 'sfxVolume', name: '战斗音效', step: 0.05}
] as const

function update(apply: () => void) {
    error.value = ''
    try {
        apply()
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '无法保存设置'
    }
}

function syncFullscreen() {
    isFullscreen.value = Boolean(document.fullscreenElement)
}

async function toggleFullscreenAsync() {
    error.value = ''
    isSwitchingFullscreen.value = true
    try {
        if (document.fullscreenElement) {
            await document.exitFullscreen()
        } else {
            await document.documentElement.requestFullscreen({navigationUI: 'hide'})
        }
    } catch (cause) {
        error.value = cause instanceof Error ? `切换全屏失败: ${cause.message}` : '切换全屏失败'
    } finally {
        syncFullscreen()
        isSwitchingFullscreen.value = false
    }
}

onMounted(() => {
    panel.value?.showModal()
    document.addEventListener('fullscreenchange', syncFullscreen)
})

onUnmounted(() => document.removeEventListener('fullscreenchange', syncFullscreen))
</script>

<template>
  <dialog ref="panel" aria-label="游戏设置" @close="$emit('close')">
    <div class="title"><strong>游戏设置</strong><button aria-label="关闭设置" @click="panel?.close()">×</button></div>
    <label v-for="c in controls" :key="c.key">
      {{ c.name }}
      <input type="range" :min="SETTING_RULES[c.key].min" :max="SETTING_RULES[c.key].max" :step="c.step" :value="preferences[c.key]" :aria-label="c.name"
        @input="update(() => settings.update({[c.key]: ($event.target as HTMLInputElement).valueAsNumber}))">
      <output>{{ c.key === 'mouseSensitivity' ? preferences[c.key].toFixed(1) : Math.round(preferences[c.key]*100)+'%' }}</output>
    </label>
    <label>目标帧率
      <select aria-label="目标帧率" :value="preferences.targetFrameRate" @change="update(() => settings.update({targetFrameRate: Number(($event.target as HTMLSelectElement).value)}))">
        <option v-for="fps in [30,60,90,120]" :key="fps" :value="fps">{{ fps }} FPS</option>
      </select>
    </label>
    <label v-if="canFullscreen">全屏模式<input type="checkbox" :checked="isFullscreen" :disabled="isSwitchingFullscreen" @click.prevent="toggleFullscreenAsync"></label>
    <label>显示帧率<input type="checkbox" :checked="preferences.showFps" @change="update(() => settings.update({showFps: !preferences.showFps}))"></label>
    <label>黑白模式<input type="checkbox" :checked="isMonochrome" @change="update(toggleMonochrome)"></label>
    <label>隐蔽强度
      <input type="range" aria-label="隐蔽强度" :disabled="!isMonochrome" :min="SETTING_RULES.concealment.min" :max="SETTING_RULES.concealment.max"
        step="0.01" :value="preferences.concealment" @input="update(() => settings.update({concealment: ($event.target as HTMLInputElement).valueAsNumber}))">
      <output>{{ Math.round(preferences.concealment * 100) }}%</output>
    </label>
    <TipsPanel :message="error"/>
    <div class="actions">
      <button @click="update(resetSettings)">重置设置</button>
    </div>
  </dialog>
</template>

<style scoped>
dialog {width:min(450px,94cqw); max-height:90svh; padding:20px; color:#502b19; background:linear-gradient(#fff4cf,#f6d9a2); border:6px solid #703c21; border-radius:20px; box-shadow:inset 0 0 0 3px #df9f45; overflow-wrap:anywhere}
dialog::backdrop {background:#13211dcc}
.title,.actions {display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:22px}
.actions {justify-content:flex-end; margin-top:16px}
label {display:grid; grid-template-columns:6em minmax(0,1fr) 3em; gap:8px; align-items:center; margin:14px 0}
input,select {accent-color:#945031; max-width:100%; min-width:0}
select,input[type=checkbox] { appearance:none; justify-self:start; margin:0; border:2px solid #8a5129; border-radius:7px; background:#edcb8c; color:#542c19; box-shadow:inset 0 2px 3px #703c2133; cursor:pointer }
select { grid-column:2/-1; padding:6px 32px 6px 10px; font:inherit; font-weight:bold; background:linear-gradient(45deg,transparent 50%,currentColor 50%) right 14px center/6px 6px no-repeat,linear-gradient(135deg,currentColor 50%,transparent 50%) right 8px center/6px 6px no-repeat,#edcb8c }
option { background:#ffebbf; color:#542c19 }
input[type=checkbox] { display:grid; place-content:center; width:24px; height:24px }
input[type=checkbox]:checked { background:#35624c; border-color:#1c4234; color:#ffe69e }
input[type=checkbox]:checked::after { content:""; width:10px; height:5px; border:solid currentColor; border-width:0 0 3px 3px; transform:translateY(-1px) rotate(-45deg) }
html.subdued select { appearance:auto }
output {text-align:right; font-variant-numeric:tabular-nums}
p {font-size:14px; line-height:1.5}
button {flex:none; padding:7px 12px; font-size:15px}
</style>

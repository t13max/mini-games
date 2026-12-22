<script setup lang="ts">
import UnitPortrait from './ui/components/UnitPortrait.vue'
import {framesPerSecond, preferences} from './settings/SettingsState.ts'
import {restoreTexturesAsync} from './texture/TextureStorage.ts'
import {onMounted, onUnmounted, ref, watch, computed, defineAsyncComponent} from 'vue'
import {content, restoreModsAsync} from './mod/ModStorage.ts'
import {createCatalog} from '../core/gameplay/unit/UnitCatalogBuilder.ts'
import {actions, ids, CharacterView, type Motion} from './render/CharacterView.ts'

const effectsPreview = new URLSearchParams(location.search).get('preview') === 'effects'
const EffectPreviewPanel = defineAsyncComponent(() => import('./ui/debug/EffectPreviewPanel.vue'))
const CombatScreen = defineAsyncComponent(() => import('./ui/combat/CombatScreen.vue'))
const showBattle = ref(false)
const SettingsScreen = defineAsyncComponent(() => import('./ui/settings/SettingsScreen.vue'))
const showSettings = ref(false)

const SaveSelectScreen = defineAsyncComponent(() => import('./ui/menu/SaveSelectScreen.vue'))
const showSaves = ref(false)
const ModScreen = defineAsyncComponent(() => import('./ui/menu/ModScreen.vue'))
const showMods = ref(false)
watch([showBattle, showSaves, showMods, showSettings], open => {
    if (view) view.paused = open.some(Boolean)
})
const standalone = Boolean(import.meta.env.KITTY_STANDALONE)
const restored = ref(false)
const restoring = ref(true)
const restoreError = ref('')
const catalog = computed(() => {
    const t = content.value?.tables
    return createCatalog(t?.UnitTemplate, t?.SkillTemplate, t?.StarterUnitTemplate)
})
const roles: Record<string, string> = {
    Tank: '前排守护',
    Warrior: '近战战士',
    Assassin: '突袭刺客',
    Marksman: '远程射手',
    Mage: '魔法输出',
    Support: '辅助'
}
const selected = ref(0)
const unitInfo = computed(() => catalog.value.units.find(unit => unit.id === ids[selected.value]))
const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
const error = ref('')
const active = ref<Motion>('待机')
const icons = [
    'M12 2 3 5v7q1 6 9 10 8-4 9-10V5L12 2Zm0 3v14q6-4 6-8V7Z',
    'M3 9a2 2 0 1 0 0 4h3v5H4v2h16v-2h-2v-5h3a2 2 0 1 0 0-4h-3V4h-3v5H9V4H6v5Zm6 3h6v6H9Z',
    'M12 1 8 8l-7 1 5 5-1 8 7-4 7 4-1-8 5-5-7-1Z'
]
let view: CharacterView | undefined
let lastX = 0
function drag(event: PointerEvent) {
    if (!canvas.value?.hasPointerCapture(event.pointerId)) return
    view?.rotate((event.clientX - lastX) * 0.0065 * preferences.value.mouseSensitivity)
    lastX = event.clientX
}
function begin(event: PointerEvent) {
    canvas.value?.setPointerCapture(event.pointerId)
    lastX = event.clientX
}
function play(motion: Motion) {
    view?.play(motion)
    active.value = motion
}
async function showUnit(index: number) {
    const id = ids[index]
    if (!id) throw Error('缺少预览配置')
    ready.value = false
    error.value = ''
    active.value = '待机'
    selected.value = index
    try {
        view ??= new CharacterView(canvas.value!, () => {
            active.value = '待机'
        })
        await view.load(id)
        if (view) ready.value = true
    } catch (cause) {
        view?.dispose()
        view = undefined
        console.error(cause)
        error.value = '模型加载失败，请检查网络和 WebGL 2 支持后刷新。'
    }
}
onMounted(async () => {
    void showUnit(0)
    try {
        try {
            await restoreTexturesAsync()
        } catch (cause) {
            restoreError.value = cause instanceof Error ? cause.message : '材质包恢复失败'
        }
        await restoreModsAsync()
        restored.value = true
    } catch (cause) {
        restoreError.value = cause instanceof Error ? cause.message : '读取扩展失败'
    } finally {
        restoring.value = false
    }
})
onUnmounted(() => {
    view?.dispose()
    view = undefined
})
</script>

<template>
  <header>
    <a v-if="!standalone" href="../" aria-label="返回游戏大厅">❮　大厅</a>
    <strong>小猫猫传奇</strong>
    <div class="tools">
      <button :disabled="restoring" aria-label="设置" @click="showSettings=true">⚙</button>
      <button :disabled="!restored" @click="showBattle = true">试战</button>
      <button :disabled="restoring" @click="showMods = true" :class="{ enabled: content }">Mod</button>
      <button :disabled="!restored" @click="showSaves = true">存档</button>
    </div>
  </header>
  <SettingsScreen v-if="showSettings" @close="showSettings=false"/>
  <output class="fps" v-if="preferences.showFps">{{ framesPerSecond }} FPS</output>
  <CombatScreen v-if="showBattle" @close="showBattle = false" />
  <ModScreen v-if="showMods" @close="showMods = false" @applied="restored = true; restoreError = ''" />
  <SaveSelectScreen v-if="showSaves" @close="showSaves = false" />
  <main>
    <section aria-label="角色动作预览">
      <canvas ref="canvas" @pointerdown="begin" @pointermove="drag" tabindex="0"
        @keydown.left.prevent="view?.rotate(-0.24)" @keydown.right.prevent="view?.rotate(0.24)"
        aria-label="角色模型，可左右拖动或使用方向键旋转"></canvas>
      <p class="hint">{{ restoreError || error || (ready ? '↔　拖动旋转' : '正在加载角色…') }}</p>
      <nav aria-label="角色动作">
        <button v-for="(_, motion) in actions" :key="motion" :disabled="!ready"
          :aria-pressed="active === motion" @click="play(motion)">{{ motion }}</button>
      </nav>
    </section>
    <article v-if="unitInfo">
      <div class="switch">
        <button aria-label="上一个角色" :disabled="!ready && !error" @click="showUnit((selected + ids.length - 1) % ids.length)">❮</button>
        <small>{{ selected + 1 }} / {{ ids.length }}</small>
        <button aria-label="下一个角色" :disabled="!ready && !error" @click="showUnit((selected + 1) % ids.length)">❯</button>
      </div>
      <EffectPreviewPanel v-if="effectsPreview && restored" :get-view="()=>view" :motion="active" :ready="ready"/>
      <div class="stars">{{ '★'.repeat(unitInfo.star) }}</div>
      <h1>{{ unitInfo.name }}</h1>
      <details class="gallery">
        <summary>角色图鉴 · {{ ids.length }}</summary>
        <div>
          <button v-for="(id,index) in ids" :key="id" :disabled="!ready && !error" :aria-label="catalog.units.find(u=>u.id===id)?.name" :aria-pressed="selected===index" @click="showUnit(index)">
            <UnitPortrait :id="id" :size="42"/>
          </button>
        </div>
      </details>
      <div class="role">◆　{{ roles[unitInfo.role] ?? unitInfo.role }}　◆</div>
      <dl>
        <div v-for="(value, label) in { 生命: unitInfo.hp, 攻击: unitInfo.attack, 魔法: unitInfo.magic }" :key="label">
          <dt>{{ label }}</dt><dd>{{ value }}</dd>
        </div>
      </dl>
      <h2>角色技能</h2>
      <div v-for="(skill, i) in unitInfo.skills" :key="skill.id" class="skill">
        <svg viewBox="-5 -5 34 34" aria-hidden="true"><path :d="icons[i]" fill-rule="evenodd"/></svg>
        <div><b>{{ skill.name }}</b><p>{{ skill.desc }}</p></div>
      </div>
    </article>
  </main>
</template>

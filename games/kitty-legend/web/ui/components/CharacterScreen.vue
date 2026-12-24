<script setup lang="ts">
import {characterSkins} from '../../render/CharacterSkin.ts'
import SkillIcon from './SkillIcon.vue'
import UnitPortrait from '../components/UnitPortrait.vue'
import {preferences} from '../../settings/SettingsState.ts'
import {onMounted, onUnmounted, ref, watch, computed, defineAsyncComponent} from 'vue'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {UnitManager} from '../../../gameplay/unit/UnitManager.ts'
import {actions, ids as modelIds, CharacterView, type Motion} from '../../render/CharacterView.ts'

const props = defineProps<{isStarter: boolean; busy: boolean; isPaused: boolean}>()
defineEmits<{choose: [id: number]}>()
const ScenePreviewPanel = defineAsyncComponent(() => import('../debug/ScenePreviewPanel.vue'))
const TABS = ['动画与皮肤', '场景预览', '特效预览']
const tab = ref(!props.isStarter && new URLSearchParams(location.search).get('preview') === 'effects' ? 2 : 0)
const speed = ref(1)
watch(speed, value => {
    if (view) view.speed = value
})
const EffectPreviewPanel = defineAsyncComponent(() => import('../debug/EffectPreviewPanel.vue'))
const CombatScreen = defineAsyncComponent(() => import('../combat/CombatScreen.vue'))
const showBattle = ref(false)
watch([showBattle, () => props.isPaused, tab], ([battle, paused, current]) => {
    if (view) view.paused = battle || paused || current === 1
})
const catalog = computed(() => {
    const t = TemplateManager.inst().tables
    return UnitManager.inst().createCatalog(t.UnitTemplate, t.SkillTemplate, t.StarterUnitTemplate)
})
const ids = props.isStarter ? catalog.value.starters.map(unit => unit.id) : modelIds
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
const skins = computed(() => characterSkins(ids[selected.value]!))
const skinId = ref('')
const isChangingSkin = ref(false)
const skinError = ref('')
async function changeSkinAsync(event: Event) {
    const select = event.target as HTMLSelectElement
    const id = select.value
    isChangingSkin.value = true
    skinError.value = ''
    try {
        await view!.setSkinAsync(skins.value.find(skin => skin.id === id))
        if (view) skinId.value = id
    } catch (cause) {
        console.error(cause)
        select.value = skinId.value
        skinError.value = '皮肤加载失败, 请重试.'
    } finally {
        isChangingSkin.value = false
    }
}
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
async function showUnitAsync(index: number) {
    const id = ids[index]
    if (!id) throw Error('缺少预览配置')
    ready.value = false
    skinId.value = ''
    skinError.value = ''
    error.value = ''
    active.value = '待机'
    selected.value = index
    try {
        view ??= new CharacterView(canvas.value!, () => {
            active.value = '待机'
        })
        view.speed = speed.value
        view.paused = props.isPaused || showBattle.value || tab.value === 1
        await view.load(id)
        if (view) ready.value = true
    } catch (cause) {
        view?.dispose()
        view = undefined
        console.error(cause)
        error.value = '模型加载失败, 请检查网络和 WebGL 2 支持后刷新.'
    }
}
onMounted(() => {
    void showUnitAsync(0)
})
onUnmounted(() => {
    view?.dispose()
    view = undefined
})
</script>

<template>
  <CombatScreen v-if="showBattle" @close="showBattle = false" />
  <main :class="{studio:!isStarter}">
    <nav v-if="!isStarter" aria-label="预览工具">
      <button v-for="(name,index) in TABS" :key="name" :aria-pressed="tab===index" @click="tab=index">{{name}}</button>
    </nav>
    <ScenePreviewPanel v-if="tab===1" :unit-id="ids[selected]!" :is-paused="isPaused"/>
    <section v-show="tab!==1" :aria-label="isStarter ? '开局角色展示' : '角色动作预览'">
      <canvas ref="canvas" @pointerdown="begin" @pointermove="drag" tabindex="0"
        @keydown.left.prevent="view?.rotate(-0.24)" @keydown.right.prevent="view?.rotate(0.24)"
        aria-label="角色模型，可左右拖动或使用方向键旋转"></canvas>
      <p class="hint">{{ error || skinError || (isChangingSkin ? '正在换肤...' : ready ? '↔　拖动旋转' : '正在加载角色…') }}</p>
      <div v-if="!isStarter" class="picker">
        <button aria-label="上一个角色" :disabled="isChangingSkin||(!ready&&!error)" @click="showUnitAsync((selected+ids.length-1)%ids.length)">❮</button>
        <select :value="selected" aria-label="选择预览角色" :disabled="isChangingSkin||(!ready&&!error)" @change="showUnitAsync(Number(($event.target as HTMLSelectElement).value))">
          <option v-for="(id,index) in ids" :key="id" :value="index">{{id}} · {{catalog.units.find(unit=>unit.id===id)?.name}}</option>
        </select>
        <button aria-label="下一个角色" :disabled="isChangingSkin||(!ready&&!error)" @click="showUnitAsync((selected+1)%ids.length)">❯</button>
      </div>
      <EffectPreviewPanel v-if="tab===2" :get-view="()=>view" :ready="ready" :is-paused="isPaused"/>
      <nav v-if="!isStarter&&tab===0" aria-label="角色动作">
        <button v-for="(_, motion) in actions" :key="motion" :disabled="!ready"
          :aria-pressed="active === motion" @click="play(motion)">{{ motion }}</button>
      </nav>
      <div v-if="!isStarter&&tab===0" class="tools">
        <button @click="showBattle = true">试战</button>
        <label v-if="skins.length" class="skin">换肤
          <select :value="skinId" :disabled="!ready || isChangingSkin" @change="changeSkinAsync">
            <option value="">原版</option>
            <option v-for="skin in skins" :key="skin.id" :value="skin.id">{{ skin.name }}</option>
          </select>
        </label>
        <select v-model="speed" aria-label="动作速度">
          <option v-for="rate in [0.25,0.5,1,1.5,2]" :key="rate" :value="rate">{{rate}}x 倍速</option>
        </select>
      </div>
    </section>
    <article v-if="isStarter && unitInfo">
      <div class="switch">
        <button aria-label="上一个角色" :disabled="busy || isChangingSkin || (!ready && !error)" @click="showUnitAsync((selected + ids.length - 1) % ids.length)">❮</button>
        <small>{{ selected + 1 }} / {{ ids.length }}</small>
        <button aria-label="下一个角色" :disabled="busy || isChangingSkin || (!ready && !error)" @click="showUnitAsync((selected + 1) % ids.length)">❯</button>
      </div>
      <div class="stars">{{ '★'.repeat(unitInfo.star) }}</div>
      <h1>{{ unitInfo.name }}</h1>
      <div class="choices">
        <div class="starters">
          <button v-for="(unit,index) in catalog.starters" :key="unit.id" :aria-label="unit.name" :aria-pressed="selected===index"
            :disabled="busy || isChangingSkin || (!ready && !error)" @click="showUnitAsync(index)">
            <UnitPortrait :id="unit.id" :size="36"/><small>{{ unit.name.split('·')[0] }}</small>
          </button>
        </div>
        <select aria-label="开局角色" :value="selected" :disabled="busy || isChangingSkin || (!ready && !error)" @change="showUnitAsync(Number(($event.target as HTMLSelectElement).value))">
          <option v-for="(unit,index) in catalog.starters" :key="unit.id" :value="index">{{ unit.name }} · {{ unit.star }}★</option>
        </select>
        <button class="gold" :disabled="busy" @click="$emit('choose', unitInfo.id)">确认选择</button>
        <small>每个存档只能选择一次</small>
      </div>
      <div class="role">◆　{{ roles[unitInfo.role] ?? unitInfo.role }}　◆</div>
      <dl>
        <div v-for="(value, label) in { 生命: unitInfo.hp, 攻击: unitInfo.attack, 魔法: unitInfo.magic }" :key="label">
          <dt>{{ label }}</dt><dd>{{ value }}</dd>
        </div>
      </dl>
      <h2>角色技能</h2>
      <div v-for="skill in unitInfo.skills" :key="skill.id" class="skill">
        <SkillIcon :id="skill.id"/>
        <div><b>{{ skill.name }}</b><p>{{ skill.desc }}</p></div>
      </div>
    </article>
  </main>
</template>

<style scoped>
.starters { display:grid; grid-template-columns:repeat(auto-fit,minmax(60px,1fr)); max-height:140px; overflow:auto; gap:4px }
.starters button { display:grid; justify-items:center; gap:4px; font-size:13px; padding:5px 0 }
.tools { margin-top:14px; flex-wrap:wrap; justify-content:center }
.skin { display:flex; align-items:center; gap:4px; font-size:14px }
.skin select { max-width:9em; padding:7px 4px; border-radius:8px; border:2px solid #805129; background:#392321; color:#ffe580; font:inherit }
.choices { display:grid; gap:8px; margin:12px 0; text-align:center }
select { width:100%; padding:10px; border-radius:8px; background:#fff9e6; color:inherit; font:inherit }
.studio {display:flex;flex-direction:column;gap:8px;height:calc(100dvh - 68px);min-height:0;align-items:center;padding:10px 0 12px;max-width:1160px}
.studio section {min-height:0;flex:1;width:100%;gap:7px}
.studio canvas {flex:1;min-height:0;height:0;touch-action:none}
.studio .hint {margin:0;font-size:12px;padding:3px 14px}
.studio button,.studio select {font-size:14px;padding:8px 5px}
.studio nav {padding:4px;border-radius:14px}
.studio .tools,.picker {display:flex;justify-content:center;width:min(510px,100%);gap:6px;margin:0;flex-wrap:nowrap}
.picker select {width:65%;text-align:center;font-weight:bold}
.studio .tools select {width:auto;max-width:32vw}
.studio .skin {color:#fff5ce;background:#392321;border-radius:10px;padding-left:6px}
@media(max-width:800px){.studio {height:calc(100dvh - 54px);padding:6px 0}}
@media(max-height:530px) and (orientation:landscape){
.studio {padding:3px 0;gap:4px}
.studio button,.studio select {padding:5px}
.studio section:has(fieldset) {grid-template-rows:1fr auto auto 1fr}
.studio section:has(fieldset) canvas {grid-row:1/5;grid-column:1}
.studio section:has(fieldset) .picker {grid-column:2;grid-row:2}
.studio section {display:grid;grid-template-columns:1fr 48%;grid-template-rows:1fr auto 1fr;align-content:center}
.studio canvas {grid-row:1/4;height:100%}
.studio .hint {display:none}
.picker {align-self:end}
.studio .tools {align-self:start}
}
</style>

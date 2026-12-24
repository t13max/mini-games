<script setup lang="ts">
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import {EffectCatalog, effectStyle, EFFECT_PATHS} from '../../render/EffectCatalog.ts'
import type {CharacterView} from '../../render/CharacterView.ts'
import {VfxView} from '../../render/VfxView.ts'
import {BattleAudio} from '../../render/BattleAudio.ts'

const props = defineProps<{getView: () => CharacterView | undefined; isPaused: boolean; ready: boolean}>()
const audio = new BattleAudio(TemplateManager.inst().tables)
const entries = computed(() => {
    const tables = TemplateManager.inst().tables
    const styles = new Map<string, ReturnType<typeof effectStyle> & {sound: string}>()
    function add(path: string, scale: number, sound: string) {
        if (!path) return
        if (styles.has(path)) return
        styles.set(path, {...effectStyle(path, scale), sound})
    }
    for (const row of tables.SkillTemplate) add(row.CastEffect, row.CastEffectScale, row.CastSound)
    for (const row of tables.ImpactTemplate) add(row.Effect, row.EffectScale, row.Sound)
    for (const row of tables.ProjectileTemplate) {
        add(row.Model, row.ModelScale, row.LaunchSound)
        add(row.ImpactEffect, row.ImpactEffectScale, row.ImpactSound)
    }
    for (const path of EFFECT_PATHS) add(path, 1, '')
    return [...styles.values()].sort((a, b) => a.name.localeCompare(b.name))
})
const search = ref('')
const kind = ref('')
const index = ref(0)
const mode = ref('single')
const muted = ref(true)
const scale = ref(1)

const filtered = computed(() =>
    entries.value.filter(
        row =>
            (!kind.value || row.kind === kind.value) &&
            row.name.toLowerCase().includes(search.value.trim().toLowerCase())
    )
)
const selected = computed(() => filtered.value[index.value])
function play() {
    const style = selected.value
    if (!style || !props.ready || props.isPaused) return
    const view = props.getView()
    view?.previewEffect(scene => new VfxView(scene, new EffectCatalog(TemplateManager.inst().tables)), {
        ...style,
        scale: style.scale * scale.value
    })
    if (!muted.value && style.sound) audio.play(style.sound)
    next = performance.now() + Math.max(1000, style.duration * 1000 + 450)
}
function step(delta: number) {
    const count = filtered.value.length
    if (!count) return
    index.value = (index.value + delta + count) % count
    play()
}
watch(filtered, () => {
    index.value = 0
})
watch(mode, play)
watch(muted, value => {
    if (value) audio.stop()
})
let timer: number
let next = 0
onMounted(() => {
    timer = window.setInterval(() => {
        if (mode.value === 'single' || !props.ready || props.isPaused || performance.now() < next) return
        if (mode.value === 'cycle') step(1)
        else play()
    }, 100)
})
onUnmounted(() => {
    clearInterval(timer)
    audio.dispose()
})
</script>

<template>
  <fieldset>
    <legend>特效预览 · {{ filtered.length }} / {{ entries.length }}</legend>
    <div>
      <input v-model="search" type="search" placeholder="搜索特效" aria-label="搜索特效"/>
      <select v-model="kind" aria-label="特效类别">
        <option value="">全部类别</option>
        <option v-for="key in new Set(entries.map(row=>row.kind))" :key="key">{{ key }}</option>
      </select>
    </div>
    <select v-model.number="index" aria-label="选择特效" @change="play">
      <option v-for="(row,i) in filtered" :key="i" :value="i">{{ i+1 }} · {{ row.name }} {{ row.sound }}</option>
    </select>
    <div>
      <button :disabled="!ready||!selected" @click="step(-1)">上一个</button>
      <button :disabled="!ready||!selected" @click="play">播放特效</button>
      <button :disabled="!ready||!selected" @click="step(1)">下一个</button>
    </div>
    <div>
      <select v-model="mode" aria-label="播放模式">
        <option value="single">单次</option><option value="repeat">循环</option><option value="cycle">轮播</option>
      </select>
      <label><input type="checkbox" v-model="muted"/>静音</label>
      <input type="range" min="0.25" max="2" step="0.25" v-model.number="scale" aria-label="效果缩放"/>
      ×{{ scale }}
    </div>
  </fieldset>
</template>

<style scoped>
fieldset {width:min(100%,550px);min-width:0;margin:0;padding:3px 8px;border:2px solid #ab7539;border-radius:12px;background:#40271e;color:#ffe6ac; color-scheme:dark; accent-color:#ecae4d;font-size:14px}
div {display:flex;align-items:center;gap:6px;margin:4px 0}
button,input:not([type=checkbox]),select {min-width:0;flex:1;padding:5px}
select,input[type=search] { background:#271b19; color:#ffedbd; border:1px solid #b78546; border-radius:6px }
input::placeholder { color:#dabd94 }
select {width:100%}
button {font-size:14px}
@media(max-height:530px){fieldset {grid-column:2;grid-row:3;align-self:start} div{margin:2px 0} button,input:not([type=checkbox]),select{font-size:12px;padding:3px} }
</style>

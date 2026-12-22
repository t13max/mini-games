<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import {EffectCatalog, effectStyle} from '../../render/EffectCatalog.ts'
import type {CharacterView, Motion} from '../../render/CharacterView.ts'
import {VfxView} from '../../render/VfxView.ts'
import {BattleAudio} from '../../render/BattleAudio.ts'
import {CombatReportEventType} from '../../../core/combat/report/CombatReportEventType.ts'
import {defaults} from '../../../core/combat/CombatScenario.ts'
import {content} from '../../mod/ModStorage.ts'

const props = defineProps<{getView: () => CharacterView | undefined; motion: Motion; ready: boolean}>()
const audio = new BattleAudio()
const entries = computed(() => {
    const tables = content.value?.tables ?? defaults
    const styles = new Map<string, ReturnType<typeof effectStyle>>()
    for (const row of tables.SkillTemplate)
        if (row.CastEffect) styles.set(row.CastEffect, effectStyle(row.CastEffect, row.CastEffectScale))
    for (const row of tables.ImpactTemplate)
        if (row.Effect) styles.set(row.Effect, effectStyle(row.Effect, row.EffectScale))
    for (const row of tables.ProjectileTemplate) {
        if (row.Model) styles.set(row.Model, effectStyle(row.Model, row.ModelScale))
        if (row.ImpactEffect) styles.set(row.ImpactEffect, effectStyle(row.ImpactEffect, row.ImpactEffectScale))
    }
    return [...styles.values()].sort((a, b) => a.name.localeCompare(b.name))
})
const search = ref('')
const kind = ref('')
const index = ref(0)
const cycle = ref(false)
const muted = ref(true)
const scale = ref(1)
const stats = ref<CharacterView['diagnostics']>()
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
    if (!style || !props.ready) return
    const view = props.getView()
    view?.previewEffect(scene => new VfxView(scene, new EffectCatalog(content.value?.tables ?? defaults)), {
        ...style,
        scale: style.scale * scale.value
    })
    if (!muted.value) audio.play(CombatReportEventType.SkillCast, true, false, 1)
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
watch(muted, value => {
    if (value) audio.stop()
})
let timer: number
let next = 0
onMounted(() => {
    timer = window.setInterval(() => {
        stats.value = props.getView()?.diagnostics
        if (cycle.value && props.ready && performance.now() > next) {
            step(1)
            next = performance.now() + 5000
        }
    }, 500)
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
      <option v-for="(row,i) in filtered" :key="i" :value="i">{{ i+1 }} · {{ row.name }}</option>
    </select>
    <div>
      <button :disabled="!ready||!selected" @click="step(-1)">上一个</button>
      <button :disabled="!ready||!selected" @click="play">播放特效</button>
      <button :disabled="!ready||!selected" @click="step(1)">下一个</button>
    </div>
    <div>
      <label><input type="checkbox" v-model="cycle"/>轮播</label>
      <label><input type="checkbox" v-model="muted"/>静音</label>
      <input type="range" min="0.25" max="2" step="0.25" v-model.number="scale" aria-label="效果缩放"/>
      ×{{ scale }}
    </div>
    <output v-if="stats">{{ motion }} · 几何 {{ stats.geometries }} · 纹理 {{ stats.textures }} · 绘制 {{ stats.calls }} · 三角形 {{ stats.triangles }}</output>
  </fieldset>
</template>

<style scoped>
fieldset {min-width:0;margin:8px 0;padding:10px;border:2px solid #ab7539;border-radius:12px;background:#fff1cd;color:#4f2a16;font-size:14px}
div {display:flex;align-items:center;gap:6px;margin:6px 0}
button,input:not([type=checkbox]),select {min-width:0;flex:1;padding:5px}
select {width:100%}
output {font-size:12px}
</style>

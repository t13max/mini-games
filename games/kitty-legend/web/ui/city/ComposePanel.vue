<script setup lang="ts">
import HelpButton from '../components/HelpButton.vue'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import {PromotionManager} from '../../../gameplay/promotion/PromotionManager.ts'
import {computed, ref, watch} from 'vue'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import HeroCard from '../components/HeroCard.vue'

const props = defineProps<{current: GameOverview}>()
const emit = defineEmits<{roster: [req: GameOperation]}>()
const tables = TemplateManager.inst().tables
const recipeId = ref(tables.ComposeTemplate[0]?.Id)
const recipe = computed(() => tables.ComposeTemplate.find(row => row.Id === recipeId.value))
const materials = ref<number[]>([])
const active = ref(0)
const isConfirming = ref(false)
const isChoosing = ref(false)
const template = (id: number) => tables.UnitTemplate.find(row => row.Id === id)!
const owned = (id: number) => props.current.units.filter(unit => unit.templateId === id)
const selected = computed(() => materials.value.filter(Boolean).length)
watch([recipe, () => props.current.units], () => {
    materials.value = []
    active.value = 0
})
function choice(unit: GameOverview['units'][number], index: number) {
    if (materials.value.some((id, i) => i !== index && id === unit.id)) return {canSelect: false, label: '已占用'}
    if (unit.star < recipe.value!.RequiredQuality) return {canSelect: false, label: '星级不足'}
    if (unit.level < recipe.value!.RequiredLevel) return {canSelect: false, label: ''}
    return {canSelect: true, label: unit.id === materials.value[index] ? '取消选择' : '选择'}
}
const heroes = computed(() =>
    owned(recipe.value!.CostUnitIds[active.value]!).map(unit => ({...unit, ...choice(unit, active.value)}))
)
const slots = computed(
    () =>
        recipe.value?.CostUnitIds.map((id, index) => {
            const choices = owned(id).map(unit => ({...unit, ...choice(unit, index)}))
            const hero = choices.find(unit => unit.id === materials.value[index])
            const status = hero
                ? '已选中'
                : !choices.length
                  ? '未拥有'
                  : choices.some(unit => unit.canSelect)
                    ? '可选择'
                    : (choices.find(unit => !materials.value.includes(unit.id))?.label ?? '已占用')
            const available = choices.filter(unit => !materials.value.includes(unit.id))
            const isLevelShort =
                available.length > 0 && available.every(unit => unit.level < recipe.value!.RequiredLevel)
            const isStarShort =
                available.length > 0 && available.every(unit => unit.star < recipe.value!.RequiredQuality)
            return {id, hero, status, choices, isLevelShort, isStarShort}
        }) ?? []
)
function fill() {
    materials.value = []
    recipe.value!.CostUnitIds.forEach((id, i) => {
        const hero = owned(id).find(unit => choice(unit, i).canSelect)
        if (hero) materials.value[i] = hero.id
    })
    active.value = Math.max(
        0,
        slots.value.findIndex(row => !row.hero)
    )
}
function compose() {
    const rule = recipe.value!
    isConfirming.value = false
    const req = {composeTemplateId: rule.Id, materialUnitIds: [...materials.value]}
    emit('roster', () => PromotionManager.inst().compose(req))
}
</script>
<template>
  <div v-if="recipe" class="compose">

    <div class="heading">
      <h2>合成目标</h2>
      <HelpButton title="合成说明" text="点击目标切换配方. 选择材料后, 仅显示持有的同名英雄. 合成消耗所选英雄及其重复数量, 保留装备与饰品."/>
    </div>
    <button class="target" aria-label="选择合成目标" aria-haspopup="dialog" @click="isChoosing=true">
      <HeroCard is-compact can-switch :id="recipe.ResultUnitId" :size="76" :name="template(recipe.ResultUnitId).Name" :star="template(recipe.ResultUnitId).Star"/>
    </button>
    <ChoicePanel v-if="isChoosing" title="合成目标" @close="isChoosing=false">
      <div class="hero-grid">
        <button class="hero-tile" v-for="row in tables.ComposeTemplate" :key="row.Id" :aria-pressed="recipeId===row.Id" @click="recipeId=row.Id;isChoosing=false">
          <HeroCard is-compact :id="row.ResultUnitId" :name="template(row.ResultUnitId).Name" :star="template(row.ResultUnitId).Star"/>
        </button>
      </div>
    </ChoicePanel>
    <h2>所需材料 {{ selected }}/{{ slots.length }}</h2>
    <div class="materials">
      <button v-for="(slot,i) in slots" :key="i" class="hero-tile" :class="{pending:!slot.hero}" :aria-pressed="active===i" :aria-label="'材料 '+(i+1)" @click="active=i">
        <HeroCard is-compact :id="slot.id" :name="template(slot.id).Name" :star="recipe.RequiredQuality" :level="recipe.RequiredLevel"
          :is-level-short="!slot.hero && slot.isLevelShort" :is-star-short="!slot.hero && slot.isStarShort">
          <span v-if="slot.status" :class="{chosen:slot.hero}">{{ slot.status }}</span>
        </HeroCard>
      </button>
    </div>
    <h2>持有英雄</h2>
    <div class="hero-grid" v-if="heroes.length">
      <button class="hero-tile" v-for="hero in heroes" :key="hero.id" :disabled="!hero.canSelect"
        :aria-pressed="materials[active]===hero.id" @click="materials[active]=materials[active]===hero.id ? 0 : hero.id">
        <HeroCard is-compact :is-level-short="hero.level<recipe.RequiredLevel" :is-star-short="hero.star<recipe.RequiredQuality" :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level">
          <span v-if="hero.label">{{ hero.label }}</span>
        </HeroCard>
      </button>
    </div>
    <p v-else>尚未获得该英雄</p>
    <ChoicePanel v-if="isConfirming" title="确认合成" confirm-label="确定合成" @close="isConfirming=false" @confirm="compose">
      <p>确定合成{{ template(recipe.ResultUnitId).Name }}? 所选英雄及其重复数量将被消耗, 装备和饰品保留, 原阵位清空.</p>
    </ChoicePanel>
    <div class="actions"><button @click="fill">一键选择</button><button :disabled="!selected || selected!==slots.length" aria-haspopup="dialog" @click="isConfirming=true">确认合成</button></div>
  </div>
  <p v-else>暂无合成配方</p>
</template>
<style scoped>
.hero-grid { grid-template-columns:repeat(4,minmax(0,1fr)); align-content:start; gap:4px }
.hero-grid .hero-tile { padding:5px 0; align-self:start }
.hero-grid :deep(.portrait) { max-width:16cqw }
.compose { display:grid; height:100%; grid-template-rows:auto auto auto auto auto minmax(0,1fr) auto; position:relative }
.compose>.hero-grid { max-height:none; margin:3px 0; overflow:auto; overscroll-behavior:contain }
.heading { display:flex; align-items:center }
.compose>p { margin:0; overflow:auto }
.materials :deep(.portrait) { max-width:14cqw }
@media(max-height:680px) {
  .target :deep(.portrait),.materials :deep(.portrait) { max-width:46px }
  .materials span { font-size:11px }
}
h2 { font-size:16px; margin:6px 0 }
.pending :deep(.portrait), .hero-tile:disabled :deep(.portrait) { filter:grayscale(1) brightness(.72) }
button.hero-tile:disabled { filter:none; opacity:1 }
.target { display:block; margin:6px auto; padding:0; border:0; background:none; box-shadow:none; border-radius:22% }
p { text-align:center; font-size:14px }
.materials { display:grid; grid-template-columns:repeat(auto-fit,minmax(64px,1fr)); gap:4px }
.materials span { color:#93371f }
.materials .chosen { color:#216137 }
.actions { display:flex; gap:8px }
.actions button { font-size:15px }
.materials button { padding:5px 0 }
@media(max-height:740px) {
  h2 { font-size:14px; margin:3px 0 }
  .hero-grid { margin-block:4px }
  .hero-tile { padding-block:4px }
  .actions button { padding-block:7px }
  .target { margin:3px auto }
}
</style>

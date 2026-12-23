<script setup lang="ts">
import HelpButton from '../components/HelpButton.vue'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import PagedPanel from '../components/PagedPanel.vue'
import ChoicePanel from '../components/ChoicePanel.vue'
import {EquipmentManager} from '../../../gameplay/equipment/EquipmentManager.ts'
import OptionPanel from '../components/OptionPanel.vue'
import {computed, ref, toRef} from 'vue'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import DetailIcon from '../components/DetailIcon.vue'
import ItemIcon from '../components/ItemIcon.vue'
import TrainingButton from '../components/TrainingButton.vue'

const props = defineProps<{current: GameOverview; busy: boolean; unitId?: number}>()
const emit = defineEmits<{change: [req: GameOperation]}>()
const unitId = toRef(props, 'unitId')
const tables = TemplateManager.inst().tables
const enhanceCost = (level: number) => tables.EquipEnhanceTemplate.find(row => row.Level === level + 1)!
function countOf(id: number) {
    return props.current.items.find(row => row.id === id)?.count ?? 0
}
const PARTS = ['全部部位', '握', '冠', '带', '甲', '靴', '裤', '饰品']
const ACCESSORY = 7
const SLOT_PATHS = [
    'M13 37 5 24Q3 18 9 20L14 25V11a3 3 0 0 1 6 0v9h1V7a3 3 0 0 1 6 0v13h1V10a3 3 0 0 1 6 0v12h1v-7a3 3 0 0 1 6 0v12l-6 10ZM13 39h22v6H13Z',
    'M7 33 3 11l12 9L24 5l9 15 12-9-4 22ZM8 36h32v6H8Z',
    'M3 15h9v18H3ZM36 15h9v18h-9ZM14 12h20v24H14ZM19 17v14h10V17ZM22 22h7v4h-7Z',
    'M16 4Q24 18 32 4l13 7-4 10-6-2 3 23H10l3-23-6 2-4-10ZM16 17l8 10 8-10-8 5Z',
    'M10 5h26v7H10ZM12 14h22l-2 11 9 6q4 2 3 7H9ZM9 40h35v4H9Z',
    'M10 5h28v6H10ZM10 13h28l4 29H28l-4-20-4 20H6Z',
    'M24 4a11 11 0 1 0 .01 0ZM24 8a7 7 0 1 1-.01 0ZM24 19l12 11-12 15-12-15ZM24 25l-6 6 6 7-2-7Z'
]
const part = ref(0)
const suit = ref(0)
const selected = ref<number>()
const isBrowsing = computed(() => unitId.value === undefined)
const isEnhancing = ref(false)
const isPicking = ref(false)
const suits = [{id: 0, name: '全部套装'}, ...tables.SuitTemplate.map(row => ({id: row.Id, name: row.Name}))]
const worn = computed(() => props.current.accessories.filter(row => row.owner === unitId.value))
const slots = computed(() => [
    ...PARTS.slice(1, ACCESSORY).map((name, index) => {
        const part = index + 1
        const item = props.current.equipment.find(row => row.owner === unitId.value && row.slot === part)
        return {name, part, item}
    }),
    ...[0, 1].map(index => ({
        name: '饰品 ' + (index + 1),
        part: ACCESSORY,
        item: worn.value[index]
    }))
])
const items = computed(() =>
    [...props.current.equipment, ...props.current.accessories].filter(row => {
        if (!('slot' in row)) return !suit.value && (!part.value || part.value === ACCESSORY)
        return (
            (!part.value || part.value === row.slot) &&
            (!suit.value ||
                tables.EquipTemplate.find(template => template.Id === row.templateId)!.SuitId === suit.value)
        )
    })
)
const preview = computed(() => items.value.find(row => row.id === selected.value) ?? items.value[0])
const enhancement = computed(() => {
    const item = preview.value
    if (isEnhancing.value && item && 'slot' in item && item.cost) {
        return EquipmentManager.inst().previewEnhancement(item.id)
    }
})
function open(slot: (typeof slots.value)[number]) {
    part.value = slot.part
    suit.value = 0
    selected.value = slot.item?.id
    isPicking.value = true
}
function change(operation: GameOperation) {
    isPicking.value = false
    emit('change', operation)
}
function wear(equipId: number) {
    change(() => EquipmentManager.inst().equip({equipId, unitId: unitId.value!}))
}
function remove(slot: number) {
    change(() => EquipmentManager.inst().unequip({slot, unitId: unitId.value!}))
}
function enhance(equipId: number) {
    isEnhancing.value = false
    change(() => EquipmentManager.inst().enhance({equipId}))
}
function toggleAccessory(accessoryId: number, isWorn: boolean) {
    const req = {accessoryId, unitId: unitId.value!}
    change(() => (isWorn ? EquipmentManager.inst().takeOffAccessory(req) : EquipmentManager.inst().wearAccessory(req)))
}
</script>
<template>
  <fieldset :disabled="busy">
    <div v-if="unitId!==undefined" class="row">
      <b>角色配装</b>
      <TrainingButton :key="unitId" :name="current.name" :unit-id="unitId"/>
    </div>
    <div v-if="!isBrowsing" class="slots">
      <button v-for="slot in slots" :key="slot.name" class="hero-tile"
        :aria-label="slot.name" :title="slot.item?.name" @click="open(slot)">
        <template v-if="slot.item">
          <ItemIcon :kind="slot.part===ACCESSORY?'accessories':'equipment'" :id="slot.item.templateId" :size="44"/>
          <span v-if="'level' in slot.item" class="enhance">+{{ slot.item.level }}</span>
        </template>
        <svg v-else class="empty" viewBox="0 0 48 48" fill="currentColor" fill-rule="evenodd" aria-hidden="true">
          <path :d="SLOT_PATHS[slot.part-1]"/>
        </svg>
      </button>
    </div>
    <component v-if="isBrowsing || isPicking" :is="isPicking ? ChoicePanel : 'div'" :title="isPicking ? '选择'+PARTS[part] : undefined" @close="isPicking=false">
      <div v-if="preview" class="gear">
        <b><ItemIcon :kind="'slot' in preview?'equipment':'accessories'" :id="preview.templateId" :size="42"/>{{ preview.name }}{{ 'level' in preview ? ' +'+preview.level : '' }}</b>
        <p class="attributes">{{ 'attrs' in preview ? preview.attrs.join(' · ') : preview.desc }}</p>
        <small v-if="preview.owner && preview.owner!==unitId">佩戴者 {{ current.units.find(hero=>hero.id===preview?.owner)?.name }}</small>
        <div v-if="isPicking && (!preview.owner || preview.owner===unitId) && 'slot' in preview" class="row">
          <button v-if="preview.owner" @click="remove(preview.slot)">卸下</button>
          <button v-else @click="wear(preview.id)">{{ slots[preview.slot-1]?.item ? '替换' : '穿戴' }}</button>
        </div>
        <div v-if="isBrowsing && 'slot' in preview" class="row">
          <button v-if="preview.cost" @click="isEnhancing=true">强化</button>
          <small v-else>已满级</small>
          <ChoicePanel v-if="isEnhancing" title="装备强化" @close="isEnhancing=false">
            <b>{{ preview.name }} +{{ preview.level }} → +{{ preview.level+1 }}</b>
            <p>{{ enhancement }}</p>
            <small><DetailIcon :id="enhanceCost(preview.level).CoinItemId" :required="enhanceCost(preview.level).CoinCount" :count="countOf(enhanceCost(preview.level).CoinItemId)"/>
            <DetailIcon :id="enhanceCost(preview.level).MaterialItemId" :required="enhanceCost(preview.level).MaterialCount" :count="countOf(enhanceCost(preview.level).MaterialItemId)"/></small>
            <div><button class="gold" :disabled="busy" @click="enhance(preview.id)">确认强化</button></div>
          </ChoicePanel>
        </div>
        <button class="wear-accessory" v-if="isPicking && !('slot' in preview) && (!preview.owner || preview.owner===unitId)" @click="toggleAccessory(preview.id,!!preview.owner)">{{ preview.owner ? '卸下饰品' : '佩戴' }}</button>
      </div>
      <div class="filters">
        <OptionPanel v-if="!isPicking" v-model="part" title="按部位筛选" :options="PARTS.map((name,id)=>({id,name}))" @update:model-value="suit=0"/>
        <OptionPanel v-if="part!==ACCESSORY" v-model="suit" title="按套装筛选" :options="suits"/>
    <HelpButton title="装备说明" text="点击图标查看属性. 在角色页穿戴或卸下装备, 在装备页查看强化消耗和属性变化."/>
  </div>
      <PagedPanel v-if="items.length" :key="part+'-'+suit" :items="items" :size="8" :initial-index="items.findIndex(row=>row.id===preview?.id)" @turn="selected=$event.id" v-slot="{rows}">
      <div class="hero-grid">
        <button v-for="row in rows" :key="row.id" class="hero-tile" :aria-label="row.name" :aria-pressed="preview?.id===row.id" @click="selected=row.id">
          <span class="gear-icon">
            <ItemIcon :kind="'slot' in row?'equipment':'accessories'" :id="row.templateId" :size="50"/>
            <small v-if="row.owner" class="worn">已穿戴</small>
            <small v-if="'level' in row" class="enhance">+{{ row.level }}</small>
          </span>
        </button>
      </div>
      </PagedPanel>
      <p v-else>暂无符合条件的装备或饰品</p>
    </component>
  </fieldset>
</template>
<style scoped>
.slots { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:6px }
.hero-tile { display:flex; flex-direction:column; align-items:center; gap:3px; padding:5px 1px; overflow-wrap:anywhere }
.gear-icon { position:relative; display:inline-flex }
.gear-icon :deep(img) { margin:0 }
.worn { position:absolute; left:0; top:0; background:#245540; color:white; border-radius:4px; padding:0 4px }
.slots .hero-tile { position:relative; justify-self:center; justify-content:center; width:48px; height:48px; padding:0; border:0; box-shadow:none; background:none }
.slots .hero-tile :deep(img) { width:100%; height:100%; margin:0 }
.empty { width:64%; color:#817b71; opacity:.62 }
.enhance { position:absolute; bottom:2px; right:2px; padding:0 4px; border-radius:5px; background:#291907ed; color:#fff; font:bold 11px/15px Arial,sans-serif }
.filters { display:flex; gap:8px; margin-top:10px }
.filters :deep(.trigger) { flex:1; min-width:0 }
.gear { background:#fff7df; border:1px solid #bc8b52; border-radius:12px; padding:10px; height:156px; overflow:auto; display:grid; grid-template-rows:auto minmax(0,1fr) auto; position:relative }
fieldset { min-width:0; margin:0; padding:0; border:0 }
.hero-grid { grid-template-columns:repeat(4,minmax(0,1fr)); gap:4px; margin:5px 0 }
.hero-grid button { justify-self:center; width:min(100%,80px); aspect-ratio:1; justify-content:center; padding:0; font-size:12px }
.hero-grid small { font-size:11px; margin:0 }
.attributes { overflow:auto }
.gear>.row,.gear>.wear-accessory { position:absolute; top:5px; right:8px }
.gear>b { padding-right:68px }
.gear b { display:flex; align-items:center; gap:5px }
button { flex:none; padding:7px 10px; font-size:13px }
.row { display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap; margin:8px 0 }
p,small { font-size:13px; line-height:1.6; margin:6px 0 }
</style>

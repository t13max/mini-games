<script setup lang="ts">
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import {EquipmentManager} from '../../../gameplay/equipment/EquipmentManager.ts'
import OptionPanel from '../components/OptionPanel.vue'
import {computed, ref, toRef} from 'vue'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import DetailIcon from '../components/DetailIcon.vue'
import ItemIcon from '../components/ItemIcon.vue'
import TrainingButton from '../components/TrainingButton.vue'

const props = defineProps<{current: GameOverview; busy: boolean; unitId: number}>()
const emit = defineEmits<{change: [req: GameOperation]}>()
const unitId = toRef(props, 'unitId')
const tables = TemplateManager.inst().tables
const enhanceCost = (level: number) => tables.EquipEnhanceTemplate.find(row => row.Level === level + 1)!
function countOf(id: number) {
    return props.current.items.find(row => row.id === id)?.count ?? 0
}
const PARTS = ['全部部位', '握', '冠', '带', '甲', '靴', '裤', '饰品']
const ACCESSORY = 7
const part = ref(0)
const suit = ref(0)
const selected = ref<number>()
const isBrowsing = ref(false)
const isPicking = ref(false)
const suits = [{id: 0, name: '全部套装'}, ...tables.SuitTemplate.map(row => ({id: row.Id, name: row.Name}))]
const worn = computed(() => props.current.accessories.filter(row => row.owner === unitId.value))
const slots = computed(() => [
    ...PARTS.slice(1, ACCESSORY).map((name, index) => ({
        name,
        part: index + 1,
        item: props.current.equipment.find(row => row.owner === unitId.value && row.slot === index + 1)
    })),
    ...[0, 1].map(index => ({name: '饰品 ' + (index + 1), part: ACCESSORY, item: worn.value[index]}))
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
function open(slot?: (typeof slots.value)[number]) {
    part.value = slot?.part ?? 0
    suit.value = 0
    selected.value = slot?.item?.id
    isPicking.value = !!slot
    isBrowsing.value = !slot
}
function change(operation: GameOperation) {
    isPicking.value = false
    emit('change', operation)
}
function wear(equipId: number) {
    change(() => EquipmentManager.inst().equip({equipId, unitId: unitId.value}))
}
function remove(slot: number) {
    change(() => EquipmentManager.inst().unequip({slot, unitId: unitId.value}))
}
function enhance(equipId: number) {
    change(() => EquipmentManager.inst().enhance({equipId}))
}
function toggleAccessory(accessoryId: number, isWorn: boolean) {
    const req = {accessoryId, unitId: unitId.value}
    change(() => (isWorn ? EquipmentManager.inst().takeOffAccessory(req) : EquipmentManager.inst().wearAccessory(req)))
}
</script>
<template>
  <fieldset :disabled="busy">
    <legend>角色配装</legend>
    <div class="row">
      <button @click="isBrowsing ? isBrowsing=false : open()">{{ isBrowsing ? '返回配装' : '查看全部装备' }}</button>
      <TrainingButton :key="unitId" :name="current.name" :target="{unitId}"/>
    </div>
    <div v-if="!isBrowsing" class="slots">
      <button v-for="slot in slots" :key="slot.name" class="hero-tile" :aria-label="slot.name" @click="open(slot)">
        <small>{{ slot.name }}</small>
        <template v-if="slot.item">
          <ItemIcon :kind="slot.part===ACCESSORY?'accessories':'equipment'" :id="slot.item.templateId" :size="44"/>
          <span>{{ slot.item.name }}{{ 'level' in slot.item ? ' +'+slot.item.level : '' }}</span>
        </template>
        <span v-else class="empty">+</span>
      </button>
    </div>
    <component v-if="isBrowsing || isPicking" :is="isPicking ? ChoicePanel : 'div'" :title="isPicking ? '选择'+PARTS[part] : undefined" @close="isPicking=false">
      <div v-if="preview" class="gear">
        <b><ItemIcon :kind="'slot' in preview?'equipment':'accessories'" :id="preview.templateId" :size="42"/>{{ preview.name }}</b>
        <p>{{ 'attrs' in preview ? preview.attrs.join(' · ') : preview.desc }}</p>
        <p v-if="preview.owner && preview.owner!==unitId">{{ current.units.find(hero=>hero.id===preview?.owner)?.name }} 已穿戴</p>
        <div v-else-if="'slot' in preview" class="row">
          <button v-if="preview.owner" @click="remove(preview.slot)">卸下</button>
          <button v-else @click="wear(preview.id)">{{ slots[preview.slot-1]?.item ? '替换' : '穿戴' }}</button>
          <small>+{{ preview.level }}</small>
          <template v-if="preview.cost">
            <small><DetailIcon :id="enhanceCost(preview.level).CoinItemId" :required="enhanceCost(preview.level).CoinCount" :count="countOf(enhanceCost(preview.level).CoinItemId)"/>
            <DetailIcon :id="enhanceCost(preview.level).MaterialItemId" :required="enhanceCost(preview.level).MaterialCount" :count="countOf(enhanceCost(preview.level).MaterialItemId)"/></small>
            <button @click="enhance(preview.id)">强化</button>
          </template>
          <small v-else>已满级</small>
        </div>
        <button v-else @click="toggleAccessory(preview.id,!!preview.owner)">{{ preview.owner ? '卸下饰品' : '佩戴' }}</button>
      </div>
      <div class="filters">
        <OptionPanel v-if="!isPicking" v-model="part" title="按部位筛选" :options="PARTS.map((name,id)=>({id,name}))" @update:model-value="suit=0"/>
        <OptionPanel v-if="part!==ACCESSORY" v-model="suit" title="按套装筛选" :options="suits"/>
      </div>
      <div class="hero-grid" v-if="items.length">
        <button v-for="row in items" :key="row.id" class="hero-tile" :class="{occupied:row.owner}" :aria-label="row.name" :aria-pressed="preview?.id===row.id" @click="selected=row.id">
          <ItemIcon :kind="'slot' in row?'equipment':'accessories'" :id="row.templateId" :size="46"/>
          <small>{{ 'level' in row ? '+'+row.level : '' }} {{ row.owner?'已穿戴':'' }}</small>
        </button>
      </div>
      <p v-else>暂无符合条件的装备或饰品</p>
    </component>
  </fieldset>
</template>
<style scoped>
.slots { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:6px }
.hero-tile { display:flex; flex-direction:column; align-items:center; gap:3px; padding:5px 1px; overflow-wrap:anywhere }
.hero-tile.occupied { filter:grayscale(1); opacity:.62 }
.empty { color:#b8844e; font-size:24px; line-height:44px }
.filters { display:flex; gap:8px; margin-top:10px }
.filters :deep(.trigger) { flex:1; min-width:0 }
.gear { background:#fff7df; border:1px solid #bc8b52; border-radius:12px; padding:10px; min-height:110px }
fieldset { min-width:0; margin:18px 0 0; padding:0; border:0; border-top:1px solid #bc8b52 }
legend { font-size:18px; font-weight:bold; padding:0 10px 0 0 }
button { flex:none; padding:7px 10px; font-size:13px }
.row { display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap; margin:8px 0 }
p,small { font-size:13px; line-height:1.6; margin:6px 0 }
</style>

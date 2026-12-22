<script setup lang="ts">
import {InventoryAction, EquipmentAction} from '../../../core/defines/GameplayActions.ts'
import {computed, ref, toRef} from 'vue'
import {vanillaTables} from '../../../core/template/GameTables.ts'
import type {GameOverview} from '../../../core/GameSession.ts'
import type {InventoryReq} from '../../../core/contracts/InventoryContracts.ts'
import TrainingButton from '../components/TrainingButton.vue'
import {content} from '../../mod/ModStorage.ts'

const props = defineProps<{current: GameOverview; busy: boolean; unitId: number}>()
const emit = defineEmits<{change: [req: InventoryReq]}>()
const tables = content.value?.tables ?? vanillaTables
const unitId = toRef(props, 'unitId')
const equipment = computed(() => props.current.equipment.filter(row => !row.owner || row.owner === unitId.value))
const accessories = computed(() => props.current.accessories.filter(row => !row.owner || row.owner === unitId.value))
const equipId = ref(tables.EquipTemplate[0]?.Id)
const accessoryId = ref(tables.AccessoryTemplate[0]?.Id)
const preset = computed(() => tables.EquipPresetTemplate.find(row => row.EquipId === equipId.value))
</script>

<template>
  <fieldset :disabled="busy">
    <legend>角色配装</legend>
    <div class="row">
      <b>装备 {{ equipment.filter(row => row.owner).length }}/6 · 饰品 {{ accessories.filter(row => row.owner).length }}/2</b>
      <TrainingButton :key="unitId" :name="current.name" :target="{ unitId }" />
    </div>
    <p v-if="!equipment.length && !accessories.length">背包里还没有装备和饰品。</p>
    <div v-for="row in equipment" :key="row.id" class="gear" :class="{ worn: row.owner }">
      <div class="row">
        <b>#{{ row.id }} {{ row.name }} +{{ row.level }}</b>
        <button v-if="row.owner" @click="emit('change', { action: EquipmentAction.Unequip, id: row.slot, unitId })">卸下</button>
        <button v-else @click="emit('change', { action: EquipmentAction.Equip, id: row.id, unitId })">{{ equipment.some(item => item.owner && item.slot === row.slot) ? '替换' : '穿戴' }}</button>
      </div>
      <p>{{ row.attrs.join(' · ') }}</p>
      <div v-if="row.cost" class="row">
        <small>{{ row.cost }}</small>
        <button @click="emit('change', { action: EquipmentAction.Enhance, id: row.id })">强化</button>
      </div>
      <small v-else>已满级</small>
    </div>
    <div v-for="row in accessories" :key="row.id" class="gear" :class="{ worn: row.owner }">
      <div class="row">
        <b>#{{ row.id }} {{ row.name }}</b>
        <button @click="emit('change', { action: row.owner ? EquipmentAction.TakeOffAccessory : EquipmentAction.WearAccessory, id: row.id, unitId })">{{ row.owner ? '卸下饰品' : '佩戴' }}</button>
      </div>
      <p>{{ row.desc }}</p>
    </div>
    <details>
      <summary>GM 测试工具</summary>
      <p>以下操作会向当前存档发放测试物品。</p>
      <select v-model="equipId" aria-label="装备模板">
        <option v-for="item in tables.EquipTemplate" :key="item.Id" :value="item.Id">{{ item.Name }} · 槽位 {{ item.Slot }}</option>
      </select>
      <div class="row">
        <button v-if="equipId" @click="emit('change', { action: EquipmentAction.Create, id: equipId, count: 1 })">随机词条</button>
        <button v-if="preset" @click="emit('change', { action: EquipmentAction.Preset, id: preset.Id, count: 1 })">预设词条</button>
      </div>
      <select v-model="accessoryId" aria-label="饰品模板">
        <option v-for="item in tables.AccessoryTemplate" :key="item.Id" :value="item.Id">{{ item.Name }}</option>
      </select>
      <div class="row">
        <button v-if="accessoryId" @click="emit('change', { action: EquipmentAction.CreateAccessory, id: accessoryId, count: 1 })">发放饰品</button>
      </div>
      <div class="row">
        <button @click="emit('change', { action: InventoryAction.AddItem, id: 10001, count: 63000 })">金币 +63000</button>
        <button @click="emit('change', { action: InventoryAction.AddItem, id: 10004, count: 30 })">强化石 +30</button>
      </div>
      <button @click="emit('change', { action: InventoryAction.AddItem, id: 10006, count: 1 })">体力药剂 +1</button>
    </details>
  </fieldset>
</template>

<style scoped>
fieldset { min-width:0; margin:18px 0 0; padding:0; border:0; border-top:1px solid #bc8b52 }
legend { font-size:18px; font-weight:bold; padding:0 10px 0 0 }
select { width:100%; font:inherit; color:inherit; background:#fff9e6; border:2px solid #bc8b52; border-radius:9px; padding:9px; margin-top:10px }
button { flex:none; padding:7px 10px; font-size:13px }
.row { display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap; margin:8px 0 }
.gear { border:1px solid #bf905f; border-left:5px solid #bf905f; border-radius:10px; padding:0 10px; margin-bottom:8px; background:#fff4d7 }
.worn { border-left-color:#437959; background:#f3f3ce }
p,small { font-size:13px; line-height:1.6; margin:6px 0 }
summary { cursor:pointer; padding:10px 0; font-weight:bold }
</style>

<script setup lang="ts">
import {computed, ref} from 'vue'
import type {GameOverview} from '../../../core/GameSession.ts'
import {RosterAction, InventoryAction, EquipmentAction} from '../../../core/defines/GameplayActions.ts'
import {vanillaTables} from '../../../core/template/GameTables.ts'
import {content} from '../../mod/ModStorage.ts'
import type {useSaveSelection} from '../menu/useSaveSelection.ts'
import GmPanel from './GmPanel.vue'

const props = defineProps<{game: ReturnType<typeof useSaveSelection>; current: GameOverview}>()
const {busy, changeRosterAsync, changeInventoryAsync, notice, gmOutput, executeGmAsync} = props.game
const tables = content.value?.tables ?? vanillaTables
const selected = ref(props.current.units[0]?.id)
const unit = computed(() => props.current.units.find(row => row.id === selected.value))
const itemId = ref(10003)
const amount = ref(100)
const templateId = ref(1001)
const copies = ref(1)
const equipId = ref(tables.EquipTemplate[0]?.Id)
const accessoryId = ref(tables.AccessoryTemplate[0]?.Id)
const preset = computed(() => tables.EquipPresetTemplate.find(row => row.EquipId === equipId.value))
</script>

<template>
  <fieldset :disabled="busy">
    <b>以下操作将直接写入存档「{{ current.name }}」</b>
    <p v-if="notice" role="status">{{ notice }}</p>
    <GmPanel :busy="busy" :output="gmOutput" @execute="executeGmAsync"/>
    <details>
      <summary>GM 养成测试</summary>
      <p>以下操作直接修改当前存档。</p>
      <select v-model="templateId" aria-label="角色模板"><option v-for="row in tables.UnitTemplate.filter(row => row.Id !== 9001)" :key="row.Id" :value="row.Id">{{ row.Name }}</option></select>
      <button @click="changeRosterAsync({ action: RosterAction.CreateUnit, templateId, count: 1 })">创建角色</button>
      <select v-model="selected" aria-label="目标角色">
        <option v-for="hero in current.units" :key="hero.id" :value="hero.id">{{ hero.name }} #{{ hero.id }}</option>
      </select>
      <div v-if="unit" class="line">
        <input v-model.number="copies" type="number" aria-label="重复角色数量" min="0">
        <button @click="changeRosterAsync({ action: RosterAction.Duplicate, unitId: unit.id, count: copies })">设置重复数量</button>
      </div>
      <select v-model="itemId" aria-label="道具模板"><option v-for="item in tables.ItemTemplate" :key="item.Id" :value="item.Id">{{ item.Name }}</option></select>
      <div class="line">
        <input v-model.number="amount" aria-label="发放数量" type="number" min="1">
        <button @click="changeInventoryAsync({ action: InventoryAction.AddItem, id: itemId, count: amount })">发放道具</button>
      </div>
    </details>
    <details>
      <summary>GM 测试工具</summary>
      <p>以下操作会向当前存档发放测试物品。</p>
      <select v-model="equipId" aria-label="装备模板">
        <option v-for="item in tables.EquipTemplate" :key="item.Id" :value="item.Id">{{ item.Name }} · 槽位 {{ item.Slot }}</option>
      </select>
      <div class="row">
        <button v-if="equipId" @click="changeInventoryAsync({ action: EquipmentAction.Create, id: equipId, count: 1 })">随机词条</button>
        <button v-if="preset" @click="changeInventoryAsync({ action: EquipmentAction.Preset, id: preset.Id, count: 1 })">预设词条</button>
      </div>
      <select v-model="accessoryId" aria-label="饰品模板">
        <option v-for="item in tables.AccessoryTemplate" :key="item.Id" :value="item.Id">{{ item.Name }}</option>
      </select>
      <div class="row">
        <button v-if="accessoryId" @click="changeInventoryAsync({ action: EquipmentAction.CreateAccessory, id: accessoryId, count: 1 })">发放饰品</button>
      </div>
      <div class="row">
        <button @click="changeInventoryAsync({ action: InventoryAction.AddItem, id: 10001, count: 63000 })">金币 +63000</button>
        <button @click="changeInventoryAsync({ action: InventoryAction.AddItem, id: 10004, count: 30 })">强化石 +30</button>
      </div>
      <button @click="changeInventoryAsync({ action: InventoryAction.AddItem, id: 10006, count: 1 })">体力药剂 +1</button>
    </details>

  </fieldset>
</template>

<style scoped>
fieldset { border:0; padding:0; margin:0; min-width:0; overflow-wrap:anywhere }
details { margin-top:16px }
summary { font-weight:bold; cursor:pointer }
.row,.line { display:flex; gap:6px; margin:8px 0 }
button { padding:10px; font-size:14px }
input { max-width:36% }
</style>

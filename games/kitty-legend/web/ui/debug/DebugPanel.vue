<script setup lang="ts">
import {InventoryManager} from '../../../core/gameplay/inventory/InventoryManager.ts'
import {EquipmentManager} from '../../../core/gameplay/equipment/EquipmentManager.ts'
import {UnitManager} from '../../../core/gameplay/unit/UnitManager.ts'
import {PromotionManager} from '../../../core/gameplay/promotion/PromotionManager.ts'
import {computed, ref} from 'vue'
import type {GameOverview} from '../../../core/gameplay/player/GameOverviewQuery.ts'
import {vanillaTables} from '../../../core/template/GameTables.ts'
import {content} from '../../mod/ModStorage.ts'
import type {useSaveSelection} from '../menu/useSaveSelection.ts'
import GmPanel from './GmPanel.vue'
import ItemIcon from '../components/ItemIcon.vue'

const props = defineProps<{game: ReturnType<typeof useSaveSelection>; current: GameOverview}>()
const {busy, applyOperationAsync, gmOutput, executeGmAsync} = props.game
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

function create(templateId: number) {
    void applyOperationAsync(() => UnitManager.inst().create({templateId, count: 1}))
}
function setDuplicate(unitId: number, copies: number) {
    void applyOperationAsync(() => PromotionManager.inst().setDuplicate({unitId, count: copies}))
}
function createEquip(id: number) {
    void applyOperationAsync(() => EquipmentManager.inst().create({templateId: id, count: 1}))
}
function createAccessory(id: number) {
    void applyOperationAsync(() => EquipmentManager.inst().createAccessory({templateId: id, count: 1}))
}
function createPreset(id: number) {
    void applyOperationAsync(() => EquipmentManager.inst().createPreset({presetId: id, count: 1}))
}
function grantItem(itemId: number, count: number) {
    void applyOperationAsync(() =>
        InventoryManager.inst().describeChange(itemId, () => InventoryManager.inst().add({itemId, count}))
    )
}
</script>

<template>
  <fieldset :disabled="busy">
    <b>以下操作将直接写入存档「{{ current.name }}」</b>
    <GmPanel :busy="busy" :output="gmOutput" @execute="executeGmAsync"/>
    <details>
      <summary>GM 养成测试</summary>
      <p>以下操作直接修改当前存档。</p>
      <select v-model="templateId" aria-label="角色模板"><option v-for="row in tables.UnitTemplate.filter(row => row.Id !== 9001)" :key="row.Id" :value="row.Id">{{ row.Name }}</option></select>
      <button @click="create(templateId)">创建角色</button>
      <select v-model="selected" aria-label="目标角色">
        <option v-for="hero in current.units" :key="hero.id" :value="hero.id">{{ hero.name }} #{{ hero.id }}</option>
      </select>
      <div v-if="unit" class="line">
        <input v-model.number="copies" type="number" aria-label="重复角色数量" min="0">
        <button @click="setDuplicate(unit.id, copies)">设置重复数量</button>
      </div>
      <select v-model="itemId" aria-label="道具模板"><option v-for="item in tables.ItemTemplate" :key="item.Id" :value="item.Id">{{ item.Name }}</option></select>
      <div class="line">
        <input v-model.number="amount" aria-label="发放数量" type="number" min="1">
        <button @click="grantItem(itemId, amount)">发放道具</button>
      </div>
    </details>
    <details>
      <summary>GM 测试工具</summary>
      <p>以下操作会向当前存档发放测试物品。</p>
      <div class="row">
      <ItemIcon v-if="equipId" kind="equipment" :id="equipId" :size="40"/>
      <select v-model="equipId" aria-label="装备模板">
        <option v-for="item in tables.EquipTemplate" :key="item.Id" :value="item.Id">{{ item.Name }} · 槽位 {{ item.Slot }}</option>
      </select>
      </div>
      <div class="row">
        <button v-if="equipId" @click="createEquip(equipId)">随机词条</button>
        <button v-if="preset" @click="createPreset(preset.Id)">预设词条</button>
      </div>
      <div class="row">
      <ItemIcon v-if="accessoryId" kind="accessories" :id="accessoryId" :size="40"/>
      <select v-model="accessoryId" aria-label="饰品模板">
        <option v-for="item in tables.AccessoryTemplate" :key="item.Id" :value="item.Id">{{ item.Name }}</option>
      </select>
      </div>
      <div class="row">
        <button v-if="accessoryId" @click="createAccessory(accessoryId)">发放饰品</button>
      </div>
      <div class="row">
        <button @click="grantItem(10001, 63000)">金币 +63000</button>
        <button @click="grantItem(10004, 30)">强化石 +30</button>
      </div>
      <button @click="grantItem(10006, 1)">体力药剂 +1</button>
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
.row select { flex:1; min-width:0 }
</style>

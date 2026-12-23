<script setup lang="ts">
import {EquipmentManager} from '../../../core/gameplay/equipment/EquipmentManager.ts'
import {computed, toRef} from 'vue'
import type {GameOverview} from '../../../core/gameplay/player/GameOverviewQuery.ts'
import type {GameOperation} from '../../../core/contracts/SaveContracts.ts'
import ItemIcon from '../components/ItemIcon.vue'
import {vanillaTables} from '../../../core/template/GameTables.ts'
import {content} from '../../mod/ModStorage.ts'
import TrainingButton from '../components/TrainingButton.vue'

const props = defineProps<{current: GameOverview; busy: boolean; unitId: number}>()
const emit = defineEmits<{change: [req: GameOperation]}>()
const unitId = toRef(props, 'unitId')
const tables = content.value?.tables ?? vanillaTables
const enhanceCost = (level: number) => tables.EquipEnhanceTemplate.find(row => row.Level === level + 1)!
const equipment = computed(() => props.current.equipment.filter(row => !row.owner || row.owner === unitId.value))
const accessories = computed(() => props.current.accessories.filter(row => !row.owner || row.owner === unitId.value))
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
        <b><ItemIcon kind="equipment" :id="row.templateId" :size="44"/>#{{ row.id }} {{ row.name }} +{{ row.level }}</b>
        <button v-if="row.owner" @click="emit('change', () => EquipmentManager.inst().unequip({slot:row.slot, unitId}))">卸下</button>
        <button v-else @click="emit('change', () => EquipmentManager.inst().equip({equipId:row.id, unitId}))">{{ equipment.some(item => item.owner && item.slot === row.slot) ? '替换' : '穿戴' }}</button>
      </div>
      <p>{{ row.attrs.join(' · ') }}</p>
      <div v-if="row.cost" class="row">
        <small><ItemIcon :id="enhanceCost(row.level).CoinItemId"/>{{ enhanceCost(row.level).CoinCount }}
          <ItemIcon :id="enhanceCost(row.level).MaterialItemId"/>{{ enhanceCost(row.level).MaterialCount }}</small>
        <button @click="emit('change', () => EquipmentManager.inst().enhance({equipId:row.id}))">强化</button>
      </div>
      <small v-else>已满级</small>
    </div>
    <div v-for="row in accessories" :key="row.id" class="gear" :class="{ worn: row.owner }">
      <div class="row">
        <b><ItemIcon kind="accessories" :id="row.templateId" :size="44"/>#{{ row.id }} {{ row.name }}</b>
        <button @click="emit('change', () => row.owner ? EquipmentManager.inst().takeOffAccessory({accessoryId:row.id, unitId}) : EquipmentManager.inst().wearAccessory({accessoryId:row.id, unitId}))">{{ row.owner ? '卸下饰品' : '佩戴' }}</button>
      </div>
      <p>{{ row.desc }}</p>
    </div>
  </fieldset>
</template>

<style scoped>
fieldset { min-width:0; margin:18px 0 0; padding:0; border:0; border-top:1px solid #bc8b52 }
legend { font-size:18px; font-weight:bold; padding:0 10px 0 0 }
button { flex:none; padding:7px 10px; font-size:13px }
.row { display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap; margin:8px 0 }
.gear { border:1px solid #bf905f; border-left:5px solid #bf905f; border-radius:10px; padding:0 10px; margin-bottom:8px; background:#fff4d7 }
.worn { border-left-color:#437959; background:#f3f3ce }
.gear b { display:flex; align-items:center; gap:4px; flex:1; min-width:0; overflow-wrap:anywhere }
p,small { font-size:13px; line-height:1.6; margin:6px 0 }
</style>

<script setup lang="ts">
import {ref, computed} from 'vue'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {UnitManager} from '../../../gameplay/unit/UnitManager.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import ItemIcon from '../components/ItemIcon.vue'
import UnitPortrait from '../components/UnitPortrait.vue'
const tables = TemplateManager.inst().tables
const groups = [
    {label: '添加道具', command: 'item', kind: 'items', rows: tables.ItemTemplate},
    {label: '添加英雄', command: 'unit', kind: 'units', rows: UnitManager.inst().getPlayerTemplates()},
    {label: '添加装备', command: 'equip', kind: 'equipment', rows: tables.EquipTemplate},
    {label: '添加饰品', command: 'accessory', kind: 'accessories', rows: tables.AccessoryTemplate}
] as const
const group = ref<(typeof groups)[number]>()
const amount = ref(1)
const search = ref('')
const entries = computed(() =>
    group.value?.rows.filter(row => row.Name.includes(search.value) || String(row.Id).includes(search.value))
)
function grant(id: number) {
    emit('execute', group.value!.command + ' ' + id + ' ' + amount.value)
    group.value = undefined
}
defineProps<{busy: boolean; output: string; isExpanded?: boolean}>()
const emit = defineEmits<{execute: [command: string]}>()
const gmCommand = ref('help')
</script>
<template>
        <details class="gm" :open="isExpanded">
          <summary>GM 命令</summary>
          <div class="shortcuts">
            <button v-for="row in groups" :key="row.command" :disabled="busy" @click="group=row;amount=1;search=''">{{ row.label }}</button>
            <button :disabled="busy" @click="emit('execute','stamina add 120')">体力 +120</button>
            <button :disabled="busy" @click="emit('execute','awesome')">全英雄和材料</button>
          </div>
          <ChoicePanel v-if="group" :title="group.label" @close="group=undefined">
            <input v-model.trim="search" aria-label="搜索" placeholder="名称或编号">
            <label>添加数量<input v-model.number="amount" type="number" min="1" step="1"></label>
            <div class="entries">
              <button v-for="row in entries" :key="row.Id" :disabled="busy || !Number.isSafeInteger(amount) || amount<1" @click="grant(row.Id)">
                <UnitPortrait v-if="group.kind==='units'" :id="row.Id" :size="38"/>
                <ItemIcon v-else :kind="group.kind" :id="row.Id" :size="38"/>
                {{ row.Name }} #{{ row.Id }}
              </button>
            </div>
          </ChoicePanel>
          <form @submit.prevent="emit('execute',gmCommand.trim())">
            <input v-model="gmCommand" aria-label="GM 指令" :disabled="busy" autocomplete="off">
            <button :disabled="busy || !gmCommand.trim()">执行</button>
          </form>
          <pre v-if="output" aria-live="polite">{{ output }}</pre>
        </details>
</template>
<style scoped>
.gm { margin-top:16px }
.gm summary { cursor:pointer; font-weight:700 }
.gm pre { white-space:pre-wrap; overflow-wrap:anywhere; max-height:14em; overflow:auto; font-size:13px }
button { flex:none; padding:9px 14px }
button:disabled { opacity:.5; cursor:default }
input,select { min-width:0; width:100%; border:2px solid #bc8b52; color:inherit; padding:10px; border-radius:9px; background:#fff9e6; font:inherit }
form { margin-bottom:14px }
.shortcuts,.entries { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:7px; margin:10px 0 }
.entries { max-height:45dvh; overflow:auto; padding:3px }
.entries button { display:flex; align-items:center; gap:5px; padding:5px; font-size:12px; overflow-wrap:anywhere }
.shortcuts button { font-size:14px; padding:9px 2px }
label { display:flex; align-items:center; white-space:nowrap; gap:10px; margin:8px 0 }
form { display:flex; gap:10px; align-items:center }
</style>

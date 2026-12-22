<script setup lang="ts">
import {ref, onMounted} from 'vue'
import {useSaveSelection} from './useSaveSelection.ts'
import {content} from '../../mod/ModStorage.ts'
import UnitPortrait from '../components/UnitPortrait.vue'
import RosterPanel from '../city/RosterPanel.vue'
import InventoryPanel from '../city/InventoryPanel.vue'
import GmPanel from '../debug/GmPanel.vue'
const panel = ref<HTMLDialogElement>()
const {
    slots,
    name,
    newName,
    candidate,
    starters,
    current,
    busy,
    message,
    notice,
    gmOutput,
    importInput,
    transferAsync,
    executeGmAsync,
    loadAsync,
    createAsync,
    selectAsync,
    changeInventoryAsync,
    changeRosterAsync,
    changeShopAsync
} = useSaveSelection()
onMounted(() => {
    panel.value?.showModal()
    void loadAsync('')
})
defineEmits<{close: []}>()
</script>

<template>
  <dialog ref="panel" @close="$emit('close')" aria-label="冒险存档">
    <div class="title"><b>冒险存档</b><button aria-label="关闭" @click="panel?.close()">×</button></div>
    <p>{{ content ? '当前 Mod 组合使用独立存档。' : '进度保存在当前浏览器。' }}</p>
    <form @submit.prevent="createAsync">
      <input v-model="newName" placeholder="输入新存档名" aria-label="新存档名" maxlength="32">
      <button :disabled="busy || !newName.trim()">新建存档</button>
    </form>
    <div class="save-actions">
        <input hidden ref="importInput" :disabled="busy" type="file" accept="application/json,.json" @change="transferAsync('import')">
        <button :disabled="busy" @click="importInput?.click()">导入存档</button>
        <button v-if="current" :disabled="busy" @click="transferAsync('export')">导出存档</button>
        <button v-if="current" :disabled="busy" @click="transferAsync('delete')">删除存档</button>
    </div>
    <p role="alert" v-if="message">{{ message }}</p>
    <template v-if="slots.length">
      <select aria-label="选择存档" :value="name" :disabled="busy" @change="loadAsync(($event.target as HTMLSelectElement).value)">
        <option v-for="slot in slots" :key="slot" :value="slot">{{ slot }}</option>
      </select>
    </template>
    <template v-if="current">
      <p v-if="current.selected">角色 {{ current.unitCount }}　战力 {{ current.power }}</p>
      <p>第 {{ current.day }} 天　体力 {{ current.stamina }}　阵容 {{ current.formations }}</p>
      <template v-if="!current.selected">
        <h3>选择开局角色</h3>
        <div class="candidate">
        <UnitPortrait :id="candidate"/>
        <select v-model="candidate" :disabled="busy" aria-label="开局角色">
          <option disabled :value="undefined">请选择一位角色</option>
          <option v-for="unit in starters" :key="unit.id" :value="unit.id">{{ unit.name }} · {{ unit.star }}★</option>
        </select>
        </div>
        <p>每个存档只能选择一次。</p>
        <button class="claim" :disabled="busy || !candidate" @click="selectAsync">确认领取</button>
      </template>
      <template v-else>
        <RosterPanel @sync="current = $event" @clear="message = notice = ''" :key="current.name" :current="current" :busy="busy" :notice="notice"
          @shop="changeShopAsync" @inventory="changeInventoryAsync" @roster="changeRosterAsync" />
        <GmPanel :busy="busy" :output="gmOutput" @execute="executeGmAsync" />
        <InventoryPanel :busy="busy" :current="current" @change="changeInventoryAsync" />
      </template>
    </template>
  </dialog>
</template>

<style scoped>
.candidate { display:flex; gap:12px; align-items:center }
.candidate select { min-width:0; flex:1 }
dialog { width:min(500px,94vw); padding:22px; background:linear-gradient(#fff4cf,#f6d9a2); border:6px solid #703c21; border-radius:20px; color:#502b19; box-shadow:inset 0 0 0 3px #df9f45,0 10px 36px #20140c80 }
dialog::backdrop { background:#13211dcc }
.title, form { display:flex; gap:10px; align-items:center; justify-content:space-between }
.title { font-size:22px }
button { flex:none; padding:9px 14px }
button:disabled { opacity:.5; cursor:default }
input,select { min-width:0; width:100%; border:2px solid #bc8b52; color:inherit; padding:10px; border-radius:9px; background:#fff9e6; font:inherit }
form { margin-bottom:14px }
h3 { border-bottom:1px solid #bc8b52; padding-bottom:6px }
p { font-size:15px }
[role=alert] { position:sticky; top:0; z-index:1; padding:8px; background:#ffe4bf; color:#98270d }
.claim { width:100% }
</style>

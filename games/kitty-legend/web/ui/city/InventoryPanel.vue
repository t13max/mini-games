<script setup lang="ts">
import {InventoryManager} from '../../../core/gameplay/inventory/InventoryManager.ts'
import ItemIcon from '../components/ItemIcon.vue'
import type {GameOverview} from '../../../core/gameplay/player/GameOverviewQuery.ts'
import type {GameOperation} from '../../../core/contracts/SaveContracts.ts'
defineProps<{current: GameOverview; busy: boolean}>()
const emit = defineEmits<{change: [req: GameOperation]}>()
</script>
<template>
        <h3>背包</h3>
        <div class="bag">
        <p v-for="item in current.items" :key="item.id">
          <span class="icon"><ItemIcon :id="item.id" :size="50"/><b>× {{ item.count }}</b></span>{{ item.name }}
          <button v-if="item.usable" :disabled="busy" @click="emit('change', () => InventoryManager.inst().describeChange(item.id, () => InventoryManager.inst().use({itemId:item.id,count:1})))">使用</button>
        </p></div>
        <template v-if="current.equipment.length">
          <h3>装备 · {{ current.equipment.length }}</h3>
          <div class="bag">
            <p v-for="row in current.equipment" :key="row.id">
              <ItemIcon kind="equipment" :id="row.templateId" :size="46"/>
              {{ row.name }} +{{ row.level }}
              <small>#{{ row.id }} · {{ row.owner ? '已穿戴' : '未穿戴' }}</small>
            </p>
          </div>
        </template>
        <template v-if="current.accessories.length">
          <h3>饰品 · {{ current.accessories.length }}</h3>
          <div class="bag">
            <p v-for="row in current.accessories" :key="row.id">
              <ItemIcon kind="accessories" :id="row.templateId" :size="46"/>
              {{ row.name }}
              <small>#{{ row.id }} · {{ row.owner ? '已佩戴' : '未佩戴' }}</small>
            </p>
          </div>
        </template>
</template>
<style scoped>
.icon { display:grid; place-items:center; position:relative; width:58px; height:58px; border-radius:12px; background:#ecc27b; border:2px solid #b38449 }
.icon b { position:absolute; bottom:-3px; right:-3px; background:#402715; color:#fff6ce; padding:1px 4px; border-radius:4px; font-size:11px }
button { flex:none; padding:9px 14px }
button:disabled { opacity:.5; cursor:default }
h3 { border-bottom:1px solid #bc8b52; padding-bottom:6px }
.bag { display:grid; grid-template-columns:repeat(auto-fill,84px); justify-content:center; gap:8px }
p { display:flex; flex-direction:column; align-items:center; gap:6px; margin:0; padding:10px 4px; background:#fff5d8; border:1px solid #cea05c; border-radius:12px; font-size:14px; text-align:center }
</style>

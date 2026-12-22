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
          <ItemIcon :id="item.id" :size="46"/>
          {{ item.name }} × {{ item.count }}
          <button v-if="item.usable" :disabled="busy" @click="emit('change', () => InventoryManager.inst().describeChange(item.id, () => InventoryManager.inst().use({itemId:item.id,count:1})))">使用</button>
        </p></div>
</template>
<style scoped>
button { flex:none; padding:9px 14px }
button:disabled { opacity:.5; cursor:default }
h3 { border-bottom:1px solid #bc8b52; padding-bottom:6px }
.bag { display:grid; grid-template-columns:repeat(auto-fit,minmax(112px,1fr)); gap:8px }
p { display:flex; flex-direction:column; align-items:center; gap:6px; margin:0; padding:10px 4px; background:#fff5d8; border:1px solid #cea05c; border-radius:12px; font-size:14px; text-align:center }
</style>

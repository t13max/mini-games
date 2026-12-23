<script setup lang="ts">
import {InventoryManager} from '../../../gameplay/inventory/InventoryManager.ts'
import DetailIcon from '../components/DetailIcon.vue'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'

defineProps<{current: GameOverview; busy: boolean}>()
const emit = defineEmits<{change: [req: GameOperation]}>()

function useItem(itemId: number) {
    const inventory = InventoryManager.inst()
    emit('change', () => inventory.describeChange(itemId, () => inventory.use({itemId, count: 1})))
}
</script>
<template>
  <h3>背包</h3>
  <div class="bag">
    <DetailIcon v-for="item in current.items" :key="item.id" :id="item.id" :size="50" is-tile
      :count="item.count" :can-use="item.usable" :busy="busy" @use="useItem(item.id)"/>
  </div>
  <template v-for="kind in (['equipment','accessories'] as const)" :key="kind">
    <template v-if="current[kind].length">
      <h3>{{ kind==='equipment' ? '装备' : '饰品' }} · {{ current[kind].length }}</h3>
      <div class="bag gear-bag">
        <DetailIcon v-for="row in current[kind]" :key="row.id" :id="row.templateId" :kind="kind" :size="50" is-tile :is-worn="!!row.owner">
          <template v-if="'level' in row" #label><span class="level">+{{ row.level }}</span></template>
          <div v-if="'attrs' in row">强化 +{{ row.level }} · {{ row.attrs.join(' · ') }}</div>
          <div v-if="row.owner">佩戴者 {{ current.units.find(hero=>hero.id===row.owner)?.name }}</div>
        </DetailIcon>
      </div>
    </template>
  </template>
</template>
<style scoped>
h3 { border-bottom:1px solid #bc8b52; padding-bottom:6px }
.bag { display:grid; grid-template-columns:repeat(auto-fill,72px); justify-content:center; gap:8px }
.level { position:absolute; top:2px; right:3px; font:bold 12px Arial,sans-serif; color:#ffe29a; background:#402715; padding:2px 4px; border-radius:5px }
</style>

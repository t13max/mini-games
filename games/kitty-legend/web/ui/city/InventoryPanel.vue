<script setup lang="ts">
import HelpButton from '../components/HelpButton.vue'
import PagedPanel from '../components/PagedPanel.vue'
import {ref} from 'vue'
import {InventoryManager} from '../../../gameplay/inventory/InventoryManager.ts'
import DetailIcon from '../components/DetailIcon.vue'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'

const category = ref<'items' | 'equipment' | 'accessories'>('items')
const CATEGORIES = {items: '道具', equipment: '装备', accessories: '饰品'} as const
defineProps<{current: GameOverview; busy: boolean}>()
const emit = defineEmits<{change: [req: GameOperation]}>()

function useItem(itemId: number) {
    const inventory = InventoryManager.inst()
    emit('change', () => inventory.describeChange(itemId, () => inventory.use({itemId, count: 1})))
}
</script>
<template>
  <div class="categories">
      <HelpButton title="背包说明" text="点击图标查看详情. 可使用的道具会显示使用按钮, 装备和饰品可在角色页穿戴."/>
    <button v-for="(name,key) in CATEGORIES" :key="key" :aria-pressed="category===key" :class="{gold:category===key}" @click="category=key">{{ name }} · {{ current[key].length }}</button>
  </div>
  <p v-if="!current[category].length">暂无{{ CATEGORIES[category] }}</p>
  <PagedPanel v-else-if="category==='items'" :items="current.items" :size="16" v-slot="{rows}">
  <div class="bag">
    <DetailIcon v-for="item in rows" :key="item.id" :id="item.id" :size="50" is-tile
      :count="item.count" :can-use="item.usable" :busy="busy" @use="useItem(item.id)"/>
  </div>
  </PagedPanel>
  <PagedPanel v-else :key="category" :items="[...current[category]]" :size="16" v-slot="{rows}">
      <div class="bag gear-bag">
        <DetailIcon v-for="row in rows" :key="row.id" :id="row.templateId" :kind="category" :size="50" is-tile :is-worn="!!row.owner">
          <template v-if="'level' in row" #label><span class="level">+{{ row.level }}</span></template>
          <div v-if="'attrs' in row">强化 +{{ row.level }} · {{ row.attrs.join(' · ') }}</div>
          <div v-if="row.owner">佩戴者 {{ current.units.find(hero=>hero.id===row.owner)?.name }}</div>
        </DetailIcon>
      </div>
  </PagedPanel>
</template>
<style scoped>
.categories { display:flex; gap:5px; margin-bottom:10px }
.categories>button:not(.help) { font-size:13px; padding:8px 0 }
.bag { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(72px,calc((100% - 18px) / 4)),1fr)); justify-items:center; gap:6px }
.bag :deep(.inspect.tile) { width:min(100%,80px); height:auto; aspect-ratio:1 }
.level { position:absolute; bottom:2px; right:3px; font:bold 12px Arial,sans-serif; color:#ffe29a; background:#402715; padding:2px 4px; border-radius:5px }
</style>

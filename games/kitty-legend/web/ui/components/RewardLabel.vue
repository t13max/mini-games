<script setup lang="ts">
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {computed} from 'vue'
import {getRewardLabels} from '../../../gameplay/reward/RewardManager.ts'
import {RewardType} from '../../../gameplay/defines/Enums.ts'
import DetailIcon from './DetailIcon.vue'
import {formatAmount} from './formatAmount.ts'

const props = defineProps<{id: number; isFirst?: boolean}>()
const tables = TemplateManager.inst().tables
const labels = computed(() =>
    getRewardLabels(tables, props.id)?.map(entry => {
        const preset =
            entry.type === RewardType.EquipPreset
                ? tables.EquipPresetTemplate.find(row => row.Id === entry.id)
                : undefined
        const kind =
            entry.type === RewardType.Unit
                ? 'units'
                : entry.type === RewardType.Accessory
                  ? 'accessories'
                  : entry.type === RewardType.Item
                    ? 'items'
                    : 'equipment'
        return {...entry, kind, id: preset?.EquipId ?? entry.id} as const
    })
)
</script>
<template>
  <span v-for="(entry,index) in labels" :key="index" class="reward">
    <b v-if="isFirst">首通</b>
    <DetailIcon v-if="entry.id!==undefined" :kind="entry.kind" :id="entry.id">
      <template #label>×{{ formatAmount(entry.count!) }}</template>
      {{ entry.text }}
    </DetailIcon>
    <template v-else>{{ entry.text }}</template>
  </span>
</template>
<style scoped>
b { position:absolute; top:-7px; left:-2px; z-index:1; pointer-events:none; font-size:10px; background:#a63917; color:white; padding:0 3px; border-radius:4px }
.reward { position:relative; display:inline-flex; align-items:center; margin:3px 6px 3px 0; vertical-align:middle }
</style>

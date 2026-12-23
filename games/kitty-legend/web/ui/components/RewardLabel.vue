<script setup lang="ts">
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {computed} from 'vue'
import {getRewardLabels} from '../../../gameplay/reward/RewardManager.ts'
import {RewardType} from '../../../gameplay/defines/Enums.ts'
import DetailIcon from './DetailIcon.vue'
import {formatAmount} from './formatAmount.ts'

const props = defineProps<{id: number}>()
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
    <DetailIcon v-if="entry.id!==undefined" :kind="entry.kind" :id="entry.id">
      <template #label>×{{ formatAmount(entry.count!) }}</template>
      {{ entry.text }}
    </DetailIcon>
    <template v-else>{{ entry.text }}</template>
  </span>
</template>
<style scoped>
.reward { display:inline-flex; align-items:center; margin:3px 6px 3px 0; vertical-align:middle }
</style>

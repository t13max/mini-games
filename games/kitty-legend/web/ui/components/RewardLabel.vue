<script setup lang="ts">
import type {RewardInfo} from '../../../gameplay/contracts/RewardContracts.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {computed} from 'vue'
import {getRewardLabels} from '../../../gameplay/reward/RewardManager.ts'
import {RewardType} from '../../../gameplay/defines/Enums.ts'
import DetailIcon from './DetailIcon.vue'
import {formatAmount} from './formatAmount.ts'

const props = defineProps<{reward: number | RewardInfo['entries']; isFirst?: boolean}>()
const isIssued = computed(() => typeof props.reward !== 'number')
const tables = TemplateManager.inst().tables
const labels = computed(() => {
    const rows =
        typeof props.reward === 'number'
            ? getRewardLabels(tables, props.reward)
            : props.reward.map(entry => ({...entry, text: entry.name + ' × ' + entry.count}))
    return rows?.map(entry => {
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
})
</script>
<template>
  <span class="group" :class="{first:isFirst,issued:isIssued}">
    <b v-if="isFirst">首通</b>
  <span v-for="(entry,index) in labels" :key="index" class="reward">
    <DetailIcon v-if="entry.id!==undefined" :kind="entry.kind" :id="entry.id">
      <template #label><span v-if="isIssued">{{ entry.text }}</span><template v-else>×{{ formatAmount(entry.count!) }}</template></template>
      {{ entry.text }}
    </DetailIcon>
    <template v-else>{{ entry.text }}</template>
  </span>
  </span>
</template>
<style scoped>
.group { flex:none; display:inline-flex; align-items:center; gap:4px }
.first { border:2px solid #b74c18; border-radius:9px; background:#ffdc87; overflow:hidden }
.first b { align-self:stretch; display:grid; place-items:center; font-size:13px; background:#a63917; color:#fff5cd; padding:0 5px }
.reward { position:relative; display:inline-flex; align-items:center; margin:3px 6px 3px 0; vertical-align:middle }
.issued { display:grid; gap:8px; margin:14px 0 }
.issued .reward { margin:0; padding:8px 12px; border:1px solid #ba8547; border-radius:10px; background:#b779261a }
.issued button { gap:6px; font-size:16px }
</style>

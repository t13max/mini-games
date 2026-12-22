<script setup lang="ts">
import {computed} from 'vue'
import {getRewardLabels} from '../../../core/gameplay/reward/RewardManager.ts'
import {RewardType} from '../../../core/defines/GameplayEnums.ts'
import {vanillaTables} from '../../../core/template/GameTables.ts'
import {content} from '../../mod/ModStorage.ts'
import ItemIcon from './ItemIcon.vue'
import UnitPortrait from './UnitPortrait.vue'

const props = defineProps<{id: number}>()
const labels = computed(() => getRewardLabels(content.value?.tables ?? vanillaTables, props.id))
</script>
<template>
  <span v-for="(entry,index) in labels" :key="index" class="reward">
    <ItemIcon v-if="entry.type === RewardType.Item" :id="entry.id!" />
    <UnitPortrait v-if="entry.type === RewardType.Unit" :id="entry.id" :size="26"/>
    {{ entry.text }}
  </span>
</template>
<style scoped>
.reward { display:inline-flex; align-items:center; margin:3px 6px 3px 0; vertical-align:middle }
</style>

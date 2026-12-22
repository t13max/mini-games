<script setup lang="ts">
import {getLoadout, getTeamLoadout} from '../../../core/gameplay/unit/LoadoutQuery.ts'
import TipsPanel from './TipsPanel.vue'
import {defineAsyncComponent, ref, shallowRef} from 'vue'
import type {prepareTraining} from '../../../core/combat/CombatScenario.ts'
import {withSaveAsync} from '../../storage/SaveStorage.ts'

const props = defineProps<{
    name: string
    target: {unitId: number} | {type: number; teamIndex: number}
    disabled?: boolean
}>()
const CombatScreen = defineAsyncComponent(() => import('../combat/CombatScreen.vue'))
const loadout = shallowRef<Parameters<typeof prepareTraining>[0]>()
const loading = ref(false)
const report = ref('')

async function trainAsync() {
    loading.value = true
    report.value = ''
    try {
        const snapshot = await withSaveAsync(props.name, () =>
            'unitId' in props.target ? getLoadout(props.target) : getTeamLoadout(props.target)
        )
        if (!snapshot) throw Error('存档角色或队伍不存在')
        loadout.value = snapshot
    } catch (error) {
        report.value = error instanceof Error ? error.message : '试战失败'
    } finally {
        loading.value = false
    }
}
</script>

<template>
  <button :disabled="disabled || loading" @click="trainAsync">{{ 'unitId' in target ? '配装试战' : '队伍试战' }}</button>
  <TipsPanel :message="report"/>
  <CombatScreen v-if="loadout" :loadout="loadout" @close="loadout = undefined" />
</template>

<style scoped>
button { flex:none; padding:7px 10px; font-size:13px }
p { font-size:13px; line-height:1.6; margin:6px 0 }
</style>

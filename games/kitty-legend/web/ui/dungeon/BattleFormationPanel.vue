<script setup lang="ts">
import {computed, toRef} from 'vue'
import type {DungeonTemplate} from '../../../gameplay/template/Templates.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import FormationBoard from '../city/FormationBoard.vue'
import FormationToolbar from '../city/FormationToolbar.vue'
import HeroSelectionPanel from '../city/HeroSelectionPanel.vue'
import {useFormation} from '../city/useFormation.ts'

const props = defineProps<{current: GameOverview; dungeon: DungeonTemplate; level: number; busy: boolean}>()
const emit = defineEmits<{roster: [req: GameOperation]}>()
const team = defineModel<number>('team', {required: true})
const formation = useFormation(
    toRef(props, 'current'),
    computed(() => props.dungeon.Type),
    team,
    operation => emit('roster', operation)
)
</script>

<template>
  <fieldset :disabled="busy">
    <FormationToolbar :formation="formation" :count="dungeon.BattleCount">
      <strong>{{ formation.modes.find(row=>row.id===dungeon.Type)?.name }} · 第 {{ level }} 层</strong>
    </FormationToolbar>
    <slot/>
    <FormationBoard :formation="formation"/>
    <HeroSelectionPanel :formation="formation"/>
  </fieldset>
</template>

<style scoped>
fieldset { min-width:0; border:0; margin:0; padding:0 }
</style>

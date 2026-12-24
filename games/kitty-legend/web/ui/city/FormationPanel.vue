<script setup lang="ts">
import {ref, toRef} from 'vue'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import OptionPanel from '../components/OptionPanel.vue'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import FormationBoard from './FormationBoard.vue'
import FormationToolbar from './FormationToolbar.vue'
import HeroSelectionPanel from './HeroSelectionPanel.vue'
import {useFormation} from './useFormation.ts'

const props = defineProps<{current: GameOverview}>()
const emit = defineEmits<{roster: [req: GameOperation]}>()
const type = ref(TemplateManager.inst().tables.FormationTemplate[0]!.Type)
const formation = useFormation(toRef(props, 'current'), type, ref(1), operation => emit('roster', operation))
</script>

<template>
  <FormationToolbar :formation="formation" :count="3">
    <OptionPanel v-model="type" title="阵容类型" :options="formation.modes"/>
  </FormationToolbar>
  <FormationBoard :formation="formation"/>
  <HeroSelectionPanel :formation="formation"/>
</template>

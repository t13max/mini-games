<script setup lang="ts">
import {ref} from 'vue'
import GuidePanel from '../city/GuidePanel.vue'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import {FormationManager} from '../../../gameplay/formation/FormationManager.ts'
import type {DungeonManager} from '../../../gameplay/dungeon/DungeonManager.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {UnitTemplate} from '../../../gameplay/template/Templates.ts'
import DetailIcon from '../components/DetailIcon.vue'
import HeroCard from '../components/HeroCard.vue'

const props = defineProps<{
    enemy: ReturnType<DungeonManager['describeChallenge']>[number]
    current: GameOverview
    limit: number
    type: number
}>()
const emit = defineEmits<{roster: [req: GameOperation]}>()
const isGuideOpen = ref(false)
function applyGuide(ids: number[]) {
    const req = {type: props.type, teamIndex: props.enemy.index, positions: Object.fromEntries(ids.entries())}
    emit('roster', () => FormationManager.inst().set(req))
}
const templates = TemplateManager.inst()
</script>

<template>
  <div class="theme"><b>{{ enemy.theme }}</b><button @click="isGuideOpen=true">克制建议</button></div>
  <GuidePanel v-if="isGuideOpen" :theme="enemy.theme" :current="current" :type="type" :team-index="enemy.index" @apply="applyGuide" @close="isGuideOpen=false"/>
  <div class="faces" role="group" :aria-label="'敌方阵容 第 '+enemy.index+' 队'">
    敌方
    <DetailIcon v-for="(monster,index) in enemy.monsters" :key="index" kind="units" :id="monster.unitId">
      <template #icon>
        <HeroCard is-compact :id="monster.unitId" :name="monster.name" :size="46"
          :star="templates.get(UnitTemplate,monster.unitId)!.Star" :level="monster.level"/>
      </template>
      第 {{ enemy.index }} 场 · Lv.{{ monster.level }}
    </DetailIcon>
    <span v-for="index in limit-enemy.monsters.length" :key="'empty'+index" class="empty">空</span>
  </div>
</template>

<style scoped>
.theme { display:flex; align-items:center; justify-content:space-between }
.theme button { flex:none; font-size:13px; padding:5px 9px }
.faces { display:flex; align-items:center; justify-content:space-evenly; gap:3px; margin:6px 0; padding:7px; background:#f3bbb0; border:2px solid #a44a3d; color:#762e26; box-shadow:inset 0 2px #ffdfcd; border-radius:10px; font-size:14px; font-weight:bold; white-space:nowrap }
.empty { display:grid; place-items:center; width:min(46px,12cqw); aspect-ratio:1; border:1px dashed #a44a3d; border-radius:26%; background:#8c3c2a20; color:#924a41; font-size:12px }
.faces :deep(.portrait) { max-width:12cqw }
</style>

<script setup lang="ts">
import type {DungeonManager} from '../../../gameplay/dungeon/DungeonManager.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {UnitTemplate} from '../../../gameplay/template/Templates.ts'
import DetailIcon from '../components/DetailIcon.vue'
import HeroCard from '../components/HeroCard.vue'

defineProps<{enemy: ReturnType<DungeonManager['describeChallenge']>[number]}>()
const templates = TemplateManager.inst()
</script>

<template>
  <div class="faces" role="group" :aria-label="'敌方阵容 第 '+enemy.index+' 队'">
    敌方
    <DetailIcon v-for="(monster,index) in enemy.monsters" :key="index" kind="units" :id="monster.unitId">
      <template #icon>
        <HeroCard is-compact :id="monster.unitId" :name="monster.name" :size="46"
          :star="templates.get(UnitTemplate,monster.unitId)!.Star" :level="monster.level"/>
      </template>
      第 {{ enemy.index }} 场 · Lv.{{ monster.level }}
    </DetailIcon>
  </div>
</template>

<style scoped>
.faces { display:flex; align-items:center; justify-content:space-evenly; gap:3px; margin:6px 0; padding:7px; background:#f3bbb0; border:2px solid #a44a3d; color:#762e26; box-shadow:inset 0 2px #ffdfcd; border-radius:10px; font-size:14px; font-weight:bold; white-space:nowrap }
.faces :deep(.portrait) { max-width:12vw }
</style>

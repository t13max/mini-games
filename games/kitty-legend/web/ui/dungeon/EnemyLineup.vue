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
  <div class="enemy">
    <b>敌阵 {{ enemy.index }} · {{ enemy.theme }}</b>
    <div class="faces">
      <DetailIcon v-for="(monster,index) in enemy.monsters" :key="index" kind="units" :id="monster.unitId">
        <template #icon>
          <HeroCard is-compact :id="monster.unitId" :name="monster.name" :size="46"
            :star="templates.get(UnitTemplate,monster.unitId)!.Star" :level="monster.level"/>
        </template>
        第 {{ enemy.index }} 场 · Lv.{{ monster.level }}
      </DetailIcon>
    </div>
  </div>
</template>

<style scoped>
.enemy { background:#fff6dc; border:1px solid #c39357; border-radius:10px; margin:8px 0; padding:7px; font-size:14px }
.faces { display:flex; justify-content:space-evenly; gap:4px; flex-wrap:wrap; margin-top:5px }
.faces :deep(.portrait) { max-width:12vw }
</style>

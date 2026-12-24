<script setup lang="ts">
import {ref} from 'vue'
import GuidePanel from './GuidePanel.vue'
import ChoicePanel from '../components/ChoicePanel.vue'
import HelpButton from '../components/HelpButton.vue'
import HeroCard from '../components/HeroCard.vue'
import TeamButtons from '../components/TeamButtons.vue'
import type {useFormation} from './useFormation.ts'

const isGuideOpen = ref(false)
const props = defineProps<{formation: ReturnType<typeof useFormation>; count: number}>()
function lineup(positions: Record<number, number>) {
    return props.formation.members.map((_, index) =>
        props.formation.current.units.find(hero => hero.id === positions[index])
    )
}
</script>

<template>
  <div class="choices">
    <slot/>
    <TeamButtons v-model="formation.teamIndex" :count="count"/>
    <button class="import" @click="isGuideOpen=true">推荐阵容</button>
    <button class="import gold" title="按职业和战力重排当前队, 保留其他队伍" @click="formation.recommend">一键布阵</button>
    <button class="import" @click="formation.isImporting=true">导入阵容</button>
    <HelpButton title="布阵说明" text="一键布阵按职业和战力重排当前队, 保留其他队伍. 点击阵位, 再点可选英雄上阵. 点击列表中本队英雄可下阵. 拖动阵位头像可换位. 阵容变动后自动保存."/>
  </div>
  <GuidePanel v-if="isGuideOpen" is-formation :current="formation.current" :type="formation.type" :team-index="formation.teamIndex" @apply="formation.saveTeam" @close="isGuideOpen=false"/>
  <ChoicePanel v-if="formation.isImporting" title="导入阵容" @close="formation.isImporting=false">
    <p v-if="!formation.sources.length">其他玩法暂无已保存阵容</p>
    <button class="source" v-for="row in formation.sources" :key="row.type+'-'+row.index" :disabled="formation.hasConflict(row)" @click="formation.importTeam(row)">
      {{ formation.modes.find(mode=>mode.id===row.type)?.name }} · 第 {{ row.index }} 队
      <span class="lineup">
        <span v-for="(hero,index) in lineup(row.positions)" :key="index">
          <HeroCard v-if="hero" is-compact :id="hero.templateId" :name="hero.name" :level="hero.level" :star="hero.star" :size="42"/>
          <span v-else>空</span>
        </span>
      </span>
      <small v-if="formation.hasConflict(row)">阵位或英雄占用冲突</small>
    </button>
  </ChoicePanel>
</template>

<style scoped>
.choices { display:flex; gap:5px; align-items:center; margin:4px 0 10px; flex-wrap:wrap }
.choices :slotted(*) { min-width:60px; flex:1; font-size:13px; padding:8px 2px; text-align:center }
.choices .import { width:auto; flex:none; font-size:13px; padding:8px 5px }
.source { display:grid; gap:5px; width:100%; margin:7px 0; font-size:14px }
.lineup { display:grid; grid-template-columns:repeat(5,1fr); align-items:center; justify-items:center }
</style>

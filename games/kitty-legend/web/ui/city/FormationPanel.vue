<script setup lang="ts">
import {FormationManager} from '../../../core/gameplay/formation/FormationManager.ts'
import {computed, ref, watch} from 'vue'
import type {GameOperation} from '../../../core/contracts/SaveContracts.ts'
import type {GameOverview} from '../../../core/gameplay/player/GameOverviewQuery.ts'
import {vanillaTables} from '../../../core/template/GameTables.ts'
import {content} from '../../mod/ModStorage.ts'
import HeroCard from '../components/HeroCard.vue'
import TrainingButton from '../components/TrainingButton.vue'

const props = defineProps<{current: GameOverview; busy: boolean; formationType?: number}>()
const emit = defineEmits<{roster: [req: GameOperation]}>()
const tables = content.value?.tables ?? vanillaTables
const type = ref(props.formationType ?? tables.FormationTemplate[0]!.Type)
const teamIndex = ref(1)
const positions = ref<number[]>([])
const active = ref(0)
const dragged = ref<number>()
const team = computed(() => props.current.teams.find(row => row.type === type.value && row.index === teamIndex.value))
const members = computed(() => positions.value.map(id => props.current.units.find(hero => hero.id === id)))
const power = computed(() => members.value.reduce((sum, hero) => sum + (hero?.power ?? 0), 0))
const saved = computed(() => !!team.value && positions.value.every((id, i) => id === (team.value?.positions[i] ?? 0)))
watch(
    [team, type, teamIndex],
    () => {
        const size = tables.FormationTemplate.find(row => row.Type === type.value)!.MaxUnits
        positions.value = Array.from({length: size}, (_, i) => team.value?.positions[i] ?? 0)
        active.value = Math.max(0, positions.value.indexOf(0))
        dragged.value = undefined
    },
    {immediate: true}
)

function assigned(id: number) {
    if (positions.value.includes(id)) return teamIndex.value
    return props.current.teams.find(
        row => row.type === type.value && row.index !== teamIndex.value && Object.values(row.positions).includes(id)
    )?.index
}
function place(id: number, slot: number) {
    const owner = id && assigned(id)
    if (props.busy || (owner && owner !== teamIndex.value)) return
    const from = positions.value.indexOf(id)
    if (id && from >= 0) positions.value[from] = positions.value[slot]!
    positions.value[slot] = id
    active.value = id ? Math.max(0, positions.value.indexOf(0)) : slot
    dragged.value = undefined
}
function saveTeam() {
    const entries = positions.value.flatMap((id, slot) => (id ? [[slot, id]] : []))
    const req = {type: type.value, teamIndex: teamIndex.value, positions: Object.fromEntries(entries)}
    emit('roster', () => FormationManager.inst().set(req))
}
</script>

<template>
  <div class="choices">
    <select v-model="type" aria-label="阵容类型"><option v-for="row in tables.FormationTemplate" :key="row.Id" :value="row.Type">{{ row.Type === 100 ? '主线塔' : '玩法 '+row.Type }}</option></select>
    <select v-model="teamIndex" aria-label="队伍"><option v-for="i in 3" :key="i" :value="i">第 {{ i }} 队</option></select>
  </div>
  <div class="board">
    <b>↑ 敌方 · 战力 {{ power }}</b>
    <div v-for="(row,r) in [members.slice(0,2),members.slice(2)]" :key="r" class="rank" :aria-label="r ? '后排' : '前排'">
      <small>{{ r ? '后排' : '前排' }}</small>
      <button v-for="(hero,i) in row" :key="i" class="hero-tile" :aria-label="'位置 '+(r*2+i)" :aria-pressed="active===r*2+i"
        :draggable="!!hero" @dragstart="dragged=hero?.id" @dragend="dragged=undefined" @dragover.prevent
        @drop.prevent="dragged && place(dragged,r*2+i)" @click="active=r*2+i">
        <HeroCard v-if="hero" :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level"/>
        <span v-else>＋<small>空位</small></span>
      </button>
    </div>
  </div>
  <div class="choices">
    <button :disabled="!positions[active]" @click="place(0,active)">下阵</button>
    <button :disabled="saved || !positions.some(Boolean)" @click="saveTeam">保存阵容</button>
    <TrainingButton :key="type+'-'+teamIndex" :name="current.name" :target="{type,teamIndex}" :disabled="!saved || busy"/>
  </div>
  <p>点击阵位后选择英雄, 或拖动头像交换位置. 请先保存再切换队伍.</p>
  <div class="hero-grid">
    <button v-for="hero in current.units" :key="hero.id" class="hero-tile" :aria-label="'上阵角色 '+hero.id"
      :disabled="!!assigned(hero.id) && (assigned(hero.id)!==teamIndex || positions[active]===hero.id)"
      :draggable="!assigned(hero.id)" @dragstart="dragged=hero.id" @dragend="dragged=undefined" @click="place(hero.id,active)">
      <HeroCard :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level">
        <span>{{ assigned(hero.id) ? '第 '+assigned(hero.id)+' 队' : '可上阵' }}</span>
      </HeroCard>
    </button>
  </div>
</template>

<style scoped>
.choices,.rank { display:flex; gap:6px; align-items:center; justify-content:center; margin-block:10px }
.choices>* { min-width:0; flex:1; font-size:13px; padding:9px 3px }
select { background:#fff9e6; color:inherit; border-radius:8px }
.board { text-align:center; background:linear-gradient(#173e39ed,#40694ee8),url('../../cover.svg') center/cover; padding:12px 5px; border:3px solid #694021; border-radius:16px; color:#ffe7aa }
.rank { position:relative; padding-inline:19px }
.rank>small { position:absolute; left:2px; writing-mode:vertical-rl; letter-spacing:3px }
.rank button { max-width:105px; min-height:102px; padding:6px 1px }
.rank button>span:not(.hero) { font-size:24px; display:grid }
.rank button small { font-size:12px }
p { font-size:13px; margin-bottom:4px }
</style>

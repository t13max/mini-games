<script setup lang="ts">
import {dungeonName, firstEmptyTeam} from '../dungeon/dungeonDisplay.ts'
import HelpButton from '../components/HelpButton.vue'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import type {DungeonTemplate} from '../../../gameplay/template/Templates.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import OptionPanel from '../components/OptionPanel.vue'
import {FormationManager} from '../../../gameplay/formation/FormationManager.ts'
import {computed, ref, watch} from 'vue'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import UnitPortrait from '../components/UnitPortrait.vue'
import HeroCard from '../components/HeroCard.vue'
import TrainingButton from '../components/TrainingButton.vue'

const props = defineProps<{current: GameOverview; busy: boolean; battleDungeon?: DungeonTemplate}>()
const emit = defineEmits<{roster: [req: GameOperation]}>()
const tables = TemplateManager.inst().tables
const type = ref(props.battleDungeon?.Type ?? tables.FormationTemplate[0]!.Type)
const teamIndex = ref(props.battleDungeon ? (firstEmptyTeam(props.current.teams, props.battleDungeon) ?? 1) : 1)
const positions = ref<number[]>([])
const active = ref(0)
const dragged = ref<number>()
const team = computed(() => props.current.teams.find(row => row.type === type.value && row.index === teamIndex.value))
const members = computed(() => positions.value.map(id => props.current.units.find(hero => hero.id === id)))
const power = computed(() => members.value.reduce((sum, hero) => sum + (hero?.power ?? 0), 0))
const saved = computed(() => !!team.value && positions.value.every((id, i) => id === (team.value?.positions[i] ?? 0)))
watch(
    [type, teamIndex],
    () => {
        const size = tables.FormationTemplate.find(row => row.Type === type.value)!.MaxUnits
        positions.value = Array.from({length: size}, (_, i) => team.value?.positions[i] ?? 0)
        active.value = Math.max(0, positions.value.indexOf(0))
        dragged.value = undefined
    },
    {immediate: true}
)

const panel = ref<'选择英雄' | '导入阵容'>()
const modes = tables.FormationTemplate.map(row => ({
    id: row.Type,
    name: dungeonName(row.Type, tables.DungeonTemplate)
}))
const sources = computed(() =>
    props.current.teams.filter(row => row.type !== type.value && Object.values(row.positions).some(Boolean))
)
function hasConflict(source: GameOverview['teams'][number]) {
    return Object.entries(source.positions).some(
        ([slot, id]) =>
            id && (Number(slot) >= positions.value.length || (assigned(id) && assigned(id) !== teamIndex.value))
    )
}
function importTeam(source: GameOverview['teams'][number]) {
    positions.value = positions.value.map((_, index) => source.positions[index] ?? 0)
    panel.value = undefined
}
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
    <OptionPanel v-if="!battleDungeon" v-model="type" title="阵容类型" :options="modes"/>
    <strong v-else>{{ modes.find(row=>row.id===type)?.name }}</strong>
    <OptionPanel v-model="teamIndex" title="队伍" :options="[1,2,3].slice(0,battleDungeon?.BattleCount??3).map(id=>({id,name:'第 '+id+' 队'}))"/>
    <HelpButton title="布阵说明" text="点击阵位选择英雄, 或拖动头像交换位置. 导入后请保存, 再切换队伍."/>
    <button @click="panel='导入阵容'">导入阵容</button>
  </div>
  <div class="board">
    <b>↑ 敌方 · 战力 {{ power }}</b>
    <div v-for="(row,r) in [members.slice(0,2),members.slice(2)]" :key="r" class="rank" :aria-label="r ? '后排' : '前排'">
      <small>{{ r ? '后排' : '前排' }}</small>
      <button v-for="(hero,i) in row" :key="i" class="hero-tile" :aria-label="'位置 '+(r*2+i)" :aria-pressed="active===r*2+i"
        :draggable="!!hero" @dragstart="dragged=hero?.id" @dragend="dragged=undefined" @dragover.prevent
        @drop.prevent="dragged && place(dragged,r*2+i)" @click="active=r*2+i;panel='选择英雄'">
        <HeroCard v-if="hero" is-compact :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level"/>
        <span v-else>＋<small>空位</small></span>
      </button>
    </div>
  </div>
  <div class="choices">
    <button :disabled="saved || !positions.some(Boolean)" @click="saveTeam">{{ battleDungeon ? '保存并返回' : '保存阵容' }}</button>
    <TrainingButton :key="type+'-'+teamIndex" :name="current.name" :target="{type,teamIndex}" :disabled="!saved || busy"/>
  </div>
  <ChoicePanel v-if="panel==='导入阵容'" title="导入阵容" @close="panel=undefined">
    <p v-if="!sources.length">其他玩法暂无已保存阵容</p>
    <button class="source" v-for="row in sources" :key="row.type+'-'+row.index" :disabled="hasConflict(row)" @click="importTeam(row)">
      {{ modes.find(mode=>mode.id===row.type)?.name }} · 第 {{ row.index }} 队
      <span class="lineup">
        <span v-for="slot in 5" :key="slot">
          <UnitPortrait v-if="row.positions[slot-1]" :id="current.units.find(hero=>hero.id===row.positions[slot-1])?.templateId" :size="40"/>
          <span v-else>空</span>
        </span>
      </span>
      <small v-if="hasConflict(row)">阵位或英雄占用冲突</small>
    </button>
  </ChoicePanel>
  <ChoicePanel v-if="panel==='选择英雄'" title="选择英雄" @close="panel=undefined">
  <button v-if="positions[active]" @click="place(0,active);panel=undefined">下阵</button>
  <div class="hero-grid">
    <button v-for="hero in current.units" :key="hero.id" class="hero-tile" :aria-label="'上阵角色 '+hero.id"
      :class="{occupied:!!assigned(hero.id)}" :disabled="!!assigned(hero.id) && (assigned(hero.id)!==teamIndex || positions[active]===hero.id)"
      @click="place(hero.id,active);panel=undefined">
      <HeroCard is-compact :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level">
        <span>{{ assigned(hero.id) ? '第 '+assigned(hero.id)+' 队' : '可上阵' }}</span>
      </HeroCard>
    </button>
  </div>
  </ChoicePanel>
</template>

<style scoped>
.source { display:grid; gap:5px; width:100%; margin:7px 0; font-size:14px }
.choices,.rank { display:flex; gap:6px; align-items:center; justify-content:center; margin-block:10px }
.choices>button.help { flex:none; padding:0 }
.choices>* { min-width:0; flex:1; font-size:13px; padding:9px 3px }
.board { text-align:center; background:linear-gradient(#173e39ed,#40694ee8),url('../../cover.svg') center/cover; padding:6px 4px; border:3px solid #694021; border-radius:16px; color:#ffe7aa }
.rank { position:relative; padding-inline:19px; margin:6px 0 0 }
.rank>small { position:absolute; left:2px; writing-mode:vertical-rl; letter-spacing:3px }
.rank button { flex:0 0 58px; height:58px; padding:0; border:0; border-radius:26% }
.rank :deep(.face) { margin:0 }
.rank button>span:not(.hero) { font-size:24px; display:grid }
.rank button small { font-size:12px }
.hero-grid button.occupied { filter:grayscale(1); opacity:.58 }
.rank :deep(.hero b) { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
.lineup { display:grid; grid-template-columns:repeat(5,1fr); align-items:center; justify-items:center }
</style>

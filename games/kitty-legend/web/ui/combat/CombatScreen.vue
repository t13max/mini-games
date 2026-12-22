<script setup lang="ts">
import {ref, onMounted} from 'vue'
import {useCombatPlayback} from './useCombatPlayback.ts'
import type {prepareTraining} from '../../../core/combat/CombatScenario.ts'
import {Constants} from '../../../core/combat/Constants.ts'
import {CombatFactionIds} from '../../../core/combat/rule/CombatRuleTypes.ts'
import {framesPerSecond, preferences} from '../../settings/SettingsState.ts'
import type {BattleInfo} from '../../../core/contracts/DungeonContracts.ts'
const props = defineProps<{
    battle?: BattleInfo
    stage?: number
    hasNext?: boolean
    loadout?: Parameters<typeof prepareTraining>[0]
}>()
defineEmits<{close: []}>()
const dialog = ref<HTMLDialogElement>()
const canvas = ref<HTMLCanvasElement>()
const {
    error,
    ready,
    paused,
    speed,
    time,
    outcome,
    isCheering,
    selected,
    equipment,
    substitutes,
    advanced,
    markNames,
    wave,
    visibleUnits,
    teams,
    toggle,
    skip,
    changeSpeed,
    loadAsync
} = useCombatPlayback(props, canvas)
onMounted(() => {
    dialog.value!.showModal()
    void loadAsync()
})
</script>

<template>
  <dialog ref="dialog" :aria-label="stage ? '冒险战斗' : battle ? '战斗回放' : '独立试战'" @cancel.prevent="$emit('close')">
    <div class="bar">
      <b v-if="stage">第 {{ stage }} 场</b>
      <b v-else-if="battle">战斗回放</b>
      <b v-else-if="loadout">{{ 'members' in loadout ? '队伍试战' : '配装试战' }}</b>
      <select v-else v-model="selected" aria-label="试战阵容" :disabled="!ready && !error" @change="loadAsync">
        <option value="duel">单挑 1v1</option>
        <option value="pair">小队 2v2</option>
        <option value="melee">混编 3v3</option>
        <option value="ranged">远程 3v3</option>
        <option value="marks">印记 3v3</option>
        <option value="ult">大招 3v3</option>
        <option value="storm">影舞 3v3</option>
        <option value="clash">击退 3v3</option>
        <option value="ambush">伏击 3v3</option>
        <option value="revive">复活 3v3</option>
        <option value="vow">圣盾 3v3</option>
        <option value="power2">二阶 · 纪律 3v3</option>
        <option value="formation2">二阶 · 灵魂 3v3</option>
        <option value="armory">套装 3v3</option>
        <option value="thorns">反甲 3v3</option>
        <option value="aegis">复活甲 3v3</option>
        <option value="army">满编 5v5</option>
        <option value="debug">原版调试 5v5</option>
        <option value="healing">治疗与持续伤害</option>
        <option value="chain">连锁</option>
        <option value="balance">生命平衡</option>
        <option value="parade">巡游</option>
        <option value="seeds">生命种子</option>
        <option value="choir">合唱</option>
        <option value="towerDefense">塔防</option>
        <option value="battleRoyale">三方混战</option>
        <option value="survival">限时生存</option>
      </select>
      <time>{{ time.toFixed(2) }} 秒</time>
      <button @click="$emit('close')">{{ stage ? (hasNext ? '下一场' : '查看结算') : battle ? '退出回放' : '退出试战' }}</button>
    </div>
    <div class="arena">
      <div class="teams" :class="{ royale: teams.length === 3 }">
        <div v-for="team in teams" :key="team.faction">
          <strong>{{ team.label }}</strong>
          {{ Math.ceil(team.hp) }} / {{ Math.ceil(team.max) }}
        </div>
      </div>
      <div v-if="advanced || selected === 'marks'" class="marks" :style="{ gridTemplateColumns: 'repeat(' + (Math.min(6,Math.max(1,visibleUnits.length > 6 ? Math.ceil(visibleUnits.length / 2) : visibleUnits.length))) + ',minmax(0,1fr))' }">
        <div v-for="unit in visibleUnits" :key="unit.id" :class="{ enemy: unit.faction === CombatFactionIds.Enemy }">
          <b>{{ unit.name.split('·')[0] }}</b>
          <div v-if="advanced" class="energy" :title="'能量 ' + unit.energy">
            <i :style="{ width: (unit.hp ? unit.energy : 0) * 100 / Constants.MAX_ENERGY + '%' }"></i>
          </div>
          <em v-if="unit.hp && time < unit.until" class="casting">{{ unit.skill }}</em>
          <em v-else-if="!unit.hp || !unit.marks.size">{{ unit.hp ? '—' : '阵亡' }}</em>
          <em v-show="unit.hp" v-for="[id, count] in unit.marks" :key="id">{{ markNames[id] }}{{ count || '' }}</em>
        </div>
      </div>
      <span class="battle-fps" v-if="preferences.showFps">{{ framesPerSecond }} FPS</span>
      <div class="field">
        <canvas ref="canvas" aria-label="战斗画面"></canvas>
        <div v-for="u in visibleUnits" :key="u.id" v-show="u.hp > 0 && u.y >= 0"
          class="meter" :class="{enemy:u.faction === CombatFactionIds.Enemy, other:u.faction !== CombatFactionIds.Player && u.faction !== CombatFactionIds.Enemy}"
          :style="{left:u.x+'%',top:u.y+'%'}" :title="u.name" role="meter" :aria-label="u.name" :aria-valuenow="u.hp" :aria-valuemax="u.max">
          <i :style="{width:u.hp / u.max * 100 + '%'}"></i>
          <b :style="{width:u.hp / u.max * 100 + '%'}"></b>
          <span v-if="u.hit" :class="{heal:u.hit.startsWith('+')}" :key="u.sequence" :style="{animationPlayState: paused ? 'paused' : 'running'}">{{ u.hit }}</span>
        </div>
      </div>
      <output v-if="error || !ready || outcome">{{ error || outcome || '正在加载战场…' }}</output>
    </div>
    <div class="bar">
      <small v-if="wave">第 {{ wave }} 波</small>
      <small v-else>{{ stage ? '冒险战斗' : battle ? '已结算，回放不重复发奖' : '独立演练，不计入存档' }}</small>
      <button v-if="!outcome" :disabled="!ready" @click="skip">{{ isCheering ? '跳过欢呼' : '跳过' }}</button>
      <button :disabled="!ready" @click="changeSpeed">{{ speed }}×</button>
      <button :disabled="!ready" @click="toggle">{{ outcome ? '重播' : paused ? '继续' : '暂停' }}</button>
    </div>
    <small v-if="substitutes.length" class="substitutes">暂用职业模型 · {{ substitutes.join('、') }}</small>
    <details v-if="equipment.length" :key="selected">
      <summary>查看双方配装</summary>
      <div v-for="(line, index) in equipment" :key="index">{{ line }}</div>
    </details>
  </dialog>
</template>

<style scoped>
dialog { width:min(96vw,900px); max-width:96vw; padding:0; background:#502d22; color:#fff2c8; border:3px solid #bc8246; border-radius:19px; box-shadow:0 14px 50px #160b08a1 }
dialog::backdrop { background:#14242bd1 }
.bar,.teams { display:flex; align-items:center; justify-content:space-between; gap:8px }
.bar { padding:10px 3%; background:linear-gradient(#844629,#502d22) }
small { margin-right:auto }
.substitutes { display:block; padding:4px 12px; color:#ffe7ac }
details { padding:0 3% 10px; font-size:13px; line-height:1.8; overflow-wrap:anywhere }
summary { cursor:pointer; color:#ffd984; padding:5px 0 }
details div:nth-child(5) { border-top:1px solid #9a6a49; margin-top:5px; padding-top:5px }
button { flex:none; padding:7px 12px; font-size:14px }
time { font-variant-numeric:tabular-nums }
.marks { display:grid; overflow-wrap:anywhere; padding:6px 1%; font-size:clamp(10px,2.85vw,14px); background:#302420bd; text-align:center }
.marks>div { min-height:4.5em }
.energy { margin:4px auto; width:88%; background:#222232; height:5px; border-radius:4px; overflow:hidden }
.energy i { display:block; height:100%; background:linear-gradient(90deg,#507cff,#80f8fb) }
.marks .casting { color:#ffe578; font-weight:bold; text-shadow:0 1px #612912 }
.marks b { color:#97f1ac }
.marks>.enemy b { color:#ffa98e }
.marks em { display:block; font-style:normal }
.marks + .field canvas { height:clamp(180px,40svh,375px) }
.field { position:relative; overflow:hidden }
.arena { position:relative; background:url('../../cover.svg') center/cover }
canvas { height:clamp(180px,52svh,420px); cursor:default }
.teams { padding:14px 4% 0; font-size:14px; text-shadow:0 1px 3px #201815; background:linear-gradient(#142523bf,transparent) }
.teams>div { width:46%; position:relative }
.teams>div:last-child { text-align:right }
select { font:inherit; font-weight:bold; color:#fff2c8; background:#502d22; border:1px solid #d69a56; border-radius:8px; padding:6px }
.meter { position:absolute; pointer-events:none; width:clamp(31px,8%,68px); height:8px; translate:-50% -100%; background:#321f1b; border:1px solid #251611; border-radius:5px; box-shadow:0 1px 2px #0009 }
.meter i,.meter b { position:absolute; inset:0 auto 0 0; border-radius:4px; background:#ffdfa0; transition:width .48s ease .18s }
.meter b { transition:width .14s; background:linear-gradient(#acff91,#25b753) }
.meter.enemy b { background:linear-gradient(#ff9379,#e12a26) }
.meter.other b { background:#bd89ff }
.teams.royale>div { width:31%; font-size:12px; overflow-wrap:anywhere }
.meter span,output { position:absolute; font-weight:900; font-size:24px }
.meter span { left:50%; bottom:7px; translate:-50% 0; color:white; font-size:clamp(13px,3vw,18px); white-space:nowrap; text-shadow:0 2px 4px #5c1801; animation:hit .85s both }
.meter span.heal { color:#a8ff88 }
@keyframes hit { to { transform:translateY(-26px); opacity:0 } }
output { top:30%; left:50%; transform:translateX(-50%); background:#351e1ad9; color:#ffda75; border-radius:30px; padding:8px 28px }
@media(max-width:450px) {
  .bar,.teams { font-size:13px }
  button { padding:7px 8px }
  canvas { height:36svh }
}
.battle-fps{position:absolute;bottom:5px;left:8px;background:#182e31bd;color:#fff6d3;padding:4px 8px;border-radius:6px;pointer-events:none}
@media(max-width:450px){.bar{gap:4px;padding:8px 2%}.bar button{padding:7px 8px}.bar small{font-size:11px}}
</style>

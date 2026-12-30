<script setup lang="ts">
import {isEnergyVisible} from './combatDisplay.ts'
import UnitPortrait from '../components/UnitPortrait.vue'
import {ref, onMounted} from 'vue'
import {useCombatPlayback} from './useCombatPlayback.ts'
import {Constants} from '../../../gameplay/combat/Constants.ts'
import {CombatFactionIds} from '../../../gameplay/combat/rule/CombatRuleTypes.ts'
import {framesPerSecond, preferences} from '../../settings/SettingsState.ts'
import type {BattleInfo} from '../../../gameplay/contracts/DungeonContracts.ts'
const props = defineProps<{
    battle?: BattleInfo
    live?: ReturnType<import('../../../gameplay/combat/CombatSeriesManager.ts').CombatSeries['next']>
    stage?: number
    hasNext?: boolean
}>()
defineEmits<{close: [completed?: boolean]}>()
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
    substitutes,
    advanced,
    markNames,
    wave,
    visibleUnits,
    allies,
    isAutomatic,
    isLive,
    canControl,
    toggleAuto,
    cast,
    drag,
    origin,
    enemy,
    beginDrag,
    moveDrag,
    cancelDrag,
    endDrag,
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
  <dialog class="combat" ref="dialog" :aria-label="stage ? '冒险战斗' : battle ? '战斗回放' : '独立试战'" @cancel.prevent="$emit('close',!!outcome && !error)">
    <div class="bar">
      <b v-if="stage">第 {{ stage }} 场</b>
      <b v-else-if="battle">战斗回放</b>
      <select v-else v-model="selected" aria-label="试战阵容" :disabled="!ready && !error" @change="loadAsync()">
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
      <button v-if="isLive" class="auto" role="switch" :aria-checked="isAutomatic" :disabled="!canControl" @click="toggleAuto">自动释放 {{ isAutomatic ? '开' : '关' }}</button>
      <time>{{ time.toFixed(2) }} 秒</time>
      <button @click="$emit('close',!!outcome && !error)">{{ stage ? (error || !outcome ? '退出挑战' : hasNext && outcome==='胜利' ? '下一场' : '查看结算') : battle ? '退出回放' : '退出试战' }}</button>
    </div>
    <div class="arena">
      <span class="fps" v-if="preferences.showFps">{{ framesPerSecond }} FPS</span>
      <div class="field">
        <canvas ref="canvas" aria-label="战斗画面" :class="{interactive:canControl}"
          @pointerdown="beginDrag" @pointermove="moveDrag" @pointerup="endDrag"
          @pointercancel="cancelDrag" @lostpointercapture="cancelDrag"></canvas>
        <svg v-if="drag?.hasMoved && origin && canControl" class="guide" :class="{lock:enemy}" aria-hidden="true">
          <line :x1="origin.x+'%'" :y1="origin.y+'%'" :x2="drag.x+'%'" :y2="drag.y+'%'"/>
          <circle :cx="drag.x+'%'" :cy="drag.y+'%'" r="13"/>
          <circle v-if="enemy" :cx="enemy.x+'%'" :cy="enemy.y+'%'" r="22"/>
        </svg>
        <div v-for="u in visibleUnits" :key="u.id" v-show="u.hp > 0 && u.y >= 0"
          class="meter" :class="{targeted:enemy?.id===u.id,enemy:u.faction === CombatFactionIds.Enemy, other:u.faction !== CombatFactionIds.Player && u.faction !== CombatFactionIds.Enemy}"
          :style="{left:u.x+'%',top:u.y+'%'}" :title="u.name" role="meter" :aria-label="u.name" :aria-valuenow="u.hp" :aria-valuemax="u.max">
          <i :style="{width:u.hp / u.max * 100 + '%'}"></i>
          <b :style="{width:u.hp / u.max * 100 + '%'}"></b>
          <div v-if="u.isSummon" class="summon">{{ u.name==='玩具小兵' ? '玩具兵' : '召唤' }}</div>
          <div v-if="u.hasUltimate" v-show="isEnergyVisible(u,time)" class="energy"><i :style="{width:u.energy*100/Constants.MAX_ENERGY+'%'}"></i></div>
          <div class="effects" v-if="advanced || selected==='marks'">
            <em v-if="time<u.until" class="casting">{{ u.skill }}</em>
            <em v-for="[id,count] in u.marks" :key="id">{{ markNames[id] }}{{ count || '' }}</em>
          </div>
          <span v-if="u.hit" :class="{heal:u.hit.startsWith('+')}" :key="u.sequence" :style="{animationPlayState: paused ? 'paused' : 'running'}">{{ u.hit }}</span>
        </div>
      </div>
      <output :class="{loading:!error && !ready && !outcome}" v-if="error || !ready || outcome">{{ error || outcome || '正在加载战场…' }}</output>
    </div>
    <div class="bar">
      <small v-if="wave">第 {{ wave }} 波</small>
      <small v-else>{{ stage ? '冒险战斗' : battle ? '已结算，回放不重复发奖' : '独立演练，不计入存档' }}</small>
      <button v-if="!outcome" :disabled="!ready" @click="skip">{{ isCheering ? '跳过欢呼' : '跳过' }}</button>
      <button :disabled="!ready" @click="changeSpeed">{{ speed }}×</button>
      <button v-if="!stage || !outcome" :disabled="!ready" @click="toggle">{{ outcome ? '重播' : paused ? '继续' : '暂停' }}</button>
    </div>
    <div v-if="allies.length" class="party" aria-label="己方角色">
      <button v-for="ally in allies" :key="ally.id" class="hero" :class="{charged:ally.canCast,dead:!ally.hp}"
        :disabled="!canControl || !ally.canCast" :title="ally.name" :aria-label="ally.hasUltimate?ally.name+' 释放大招':ally.name" @click="cast(ally.id)">
        <UnitPortrait :id="ally.templateId" :size="54"/>
        <span><i :style="{width:ally.hp/ally.max*100+'%'}"></i></span>
        <span v-if="ally.hasUltimate" class="energyBar" :class="{empty:!isEnergyVisible(ally,time)}"><i :style="{width:ally.energy/Constants.MAX_ENERGY*100+'%'}"></i></span>
        <small v-if="ally.hasUltimate && ally.hp && ally.energy>=Constants.MAX_ENERGY">{{ ally.canCast?'点击释放':'待释放' }}</small>
      </button>
    </div>
    <small v-if="substitutes.length" class="substitutes">暂用职业模型 · {{ substitutes.join('、') }}</small>
  </dialog>
</template>

<style scoped>
dialog.combat { width:min(96cqw,500px); max-width:96cqw; padding:0; background:#502d22; color:#fff2c8; border:3px solid #bc8246; border-radius:19px; box-shadow:0 14px 50px #160b08a1 }
.combat::backdrop { background:#14242bd1 }
.bar { display:flex; align-items:center; justify-content:space-between; gap:4px; flex-wrap:wrap; font-size:13px; padding:8px 2%; background:linear-gradient(#844629,#502d22) }
small { margin-right:auto; white-space:nowrap; font-size:11px }
.substitutes { display:block; padding:4px 12px; color:#ffe7ac }
button { flex:none; padding:7px 8px; font-size:14px }
time { font-variant-numeric:tabular-nums }
.loading { white-space:nowrap; font-size:clamp(16px,5cqw,24px) }
.energy { position:absolute; top:calc(100% + 1px); width:100%; height:3px; background:#142444; border-radius:4px; overflow:hidden }
.energy i { display:block; height:100%; background:#48cfff }
.effects { position:absolute; bottom:9px; width:max-content; left:50%; translate:-50% 0; white-space:nowrap; text-align:center; font-size:11px; text-shadow:0 1px 2px black }
.effects em { display:inline-block; padding:1px 3px; background:#241c17bf; font-style:normal }
.casting { color:#ffdc70 }
.field { position:relative; overflow:hidden }
.arena { position:relative; background:url('../../cover.svg') center/cover }
canvas { display:block; width:100%; height:clamp(180px,min(52svh,100svh - 265px),440px); cursor:default }
select { font:inherit; font-weight:bold; color:#fff2c8; background:#502d22; border:1px solid #d69a56; border-radius:8px; padding:6px }
.meter { position:absolute; pointer-events:none; width:clamp(31px,8%,68px); height:8px; translate:-50% -100%; background:#321f1b; border:1px solid #251611; border-radius:5px; box-shadow:0 1px 2px #0009 }
.meter>i,.meter b { position:absolute; inset:0 auto 0 0; border-radius:4px; background:#ffdfa0; transition:width .48s ease .18s }
.meter b { transition:width .14s; background:linear-gradient(#acff91,#25b753) }
.meter.enemy b { background:linear-gradient(#ff9379,#e12a26) }
.meter.other b { background:#bd89ff }
.meter span,output { position:absolute; font-weight:900; font-size:24px }
.meter span { left:50%; bottom:7px; translate:-50% 0; color:white; font-size:clamp(13px,3cqw,18px); white-space:nowrap; text-shadow:0 2px 4px #5c1801; animation:hit .85s both }
.meter span.heal { color:#a8ff88 }
@keyframes hit { to { transform:translateY(-26px); opacity:0 } }
output { white-space:nowrap; max-width:98%; overflow-x:auto; top:30%; left:50%; transform:translateX(-50%); background:#351e1ad9; color:#ffda75; border-radius:30px; padding:8px 28px }
canvas.interactive { touch-action:none; cursor:grab }
canvas.interactive:active { cursor:grabbing }
.guide { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; stroke:#fff09a; stroke-width:3; fill:#ffe48144; filter:drop-shadow(0 1px 2px #411b0b) }
.guide line { stroke-dasharray:7 5 }
.guide.lock { stroke:#ff5531; fill:#ff442633 }
.meter.targeted { outline:3px solid #ff622b; box-shadow:0 0 12px #fff }
.auto[aria-checked=true] { background:linear-gradient(#478858,#21543b); color:#fff6cf }
.party { display:flex; justify-content:safe center; gap:clamp(5px,1.6cqw,16px); padding:12px 6px; overflow-x:auto; background:linear-gradient(#331b16,#603522); border-top:1px solid #bc8246 }
.party .hero { display:grid; gap:3px; padding:3px; background:#301911; border:2px solid #a07149; border-radius:14px; opacity:1; filter:none; box-shadow:0 2px 3px #200e09 }
.hero :deep(.portrait) { max-width:13cqw; border:0 }
.hero>span:not(.portrait) { display:block; height:5px; background:#121821; overflow:hidden; border-radius:4px }
.hero i { display:block; height:100%; background:#79dc69 }
.hero .empty { visibility:hidden }
.hero .energyBar i { background:#48cfff }
.party .hero { position:relative }
.hero small,.summon { position:absolute; left:50%; translate:-50% 0; padding:1px 4px; color:#fff3c3; background:#28180ee6; border-radius:4px; font-size:10px; white-space:nowrap }
.hero small { bottom:20% }
.summon { top:9px; color:#fff; background:#245746e6 }
.party .dead { filter:grayscale(1); opacity:.55 }
.party .charged { border-color:#fff49b; box-shadow:0 0 0 2px #ffaa16,0 0 12px 3px #ffb318; cursor:pointer }
.party .charged:active { transform:scale(.94) }
select { max-width:38cqw }
.arena .fps { position:absolute; top:5px; right:6px }
</style>

<script setup lang="ts">
import type {RewardInfo} from '../../../gameplay/contracts/RewardContracts.ts'
import RewardLabel from '../components/RewardLabel.vue'
import GuidePanel from './GuidePanel.vue'
import {FormationManager} from '../../../gameplay/formation/FormationManager.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import {DailyManager} from '../../../gameplay/daily/DailyManager.ts'
import {defineAsyncComponent, ref} from 'vue'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {useSaveSelection} from '../menu/useSaveSelection.ts'
import DetailIcon from '../components/DetailIcon.vue'
import {formatAmount} from '../components/formatAmount.ts'
import GmPanel from '../debug/GmPanel.vue'
import HeroCard from '../components/HeroCard.vue'
import ItemIcon from '../components/ItemIcon.vue'
import InventoryPanel from './InventoryPanel.vue'
import RosterPanel from './RosterPanel.vue'

const DungeonPanel = defineAsyncComponent(() => import('../dungeon/DungeonPanel.vue'))
defineEmits<{menu: []; settings: []}>()
const props = defineProps<{game: ReturnType<typeof useSaveSelection>; current: GameOverview}>()
const {busy, draw, notice, message, applyOperationAsync} = props.game
const TABS = ['主城', '角色', '装备', '召唤', '布阵', '合成', '商店', '背包', '副本'] as const
const tab = ref<(typeof TABS)[number]>('主城')
const isForming = ref(false)

const hasSeenSwitchHint = ref(false)
const resourceClicks = ref(0)
const isGuideOpen = ref(false)
function applyGuide(ids: number[]) {
    void applyOperationAsync(() =>
        FormationManager.inst().set({type: 100, teamIndex: 1, positions: Object.fromEntries(ids.entries())})
    )
}
const isGmOpen = ref(false)
function handleResources() {
    if (resourceClicks.value < 5) {
        resourceClicks.value++
        if (resourceClicks.value === 5) notice.value = 'Gm 已解锁, 再次点击资源栏打开'
        return
    }
    clear()
    isGmOpen.value = true
}
const {gmOutput, executeGmAsync} = props.game
const workshop = ref<HTMLElement>()
const isConfirmingDay = ref(false)
const signEntries = ref<RewardInfo['entries']>()
async function signInAsync() {
    let entries: RewardInfo['entries'] | undefined
    await applyOperationAsync(() => {
        const result = DailyManager.inst().signIn()
        if (result.success) entries = result.entries
        return result
    }, false)
    // 存档事务也成功后才展示本次实际发放的奖励.
    if (!message.value) signEntries.value = entries
}
function clear() {
    draw.value = undefined
    notice.value = message.value = ''
}

function advanceDay() {
    isConfirmingDay.value = false
    void applyOperationAsync(() => DailyManager.inst().advanceDay())
}

function open(target: typeof tab.value, forming = false) {
    clear()
    isForming.value = forming
    tab.value = target
    workshop.value?.scrollTo(0, 0)
}
</script>

<template>
  <div class="city" :aria-busy="busy">
    <header>
      <button :disabled="busy" @click="$emit('menu')">主菜单</button>
    <button class="status" aria-label="资源栏" :disabled="busy" @click="handleResources">
      <span class="identity"><b>{{ current.name }}</b>第 {{ current.day }} 天 · 战力 {{ current.power }}</span>
      <span aria-label="体力"><svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffce36" stroke="#ffef9a" stroke-linejoin="round" d="M14 2 4 14h7l-2 8 11-13h-8z"/></svg>{{ current.stamina }}</span>
      <span v-for="id in [10001,10015]" :key="id" :aria-label="id === 10001 ? '金币' : '钻石'"><ItemIcon :id="id"/>{{ formatAmount(current.items.find(row=>row.id===id)?.count ?? 0) }}</span>
    </button>
      <div class="tools">
        <button :disabled="busy" @click="isGuideOpen=true">攻略</button>
        <button :disabled="busy" @click="$emit('settings')">设置</button>
      </div>
    </header>
    <ChoicePanel v-if="signEntries" title="签到奖励" @close="signEntries=undefined">
      <h2>第 {{ current.day }} 天签到成功</h2>
      <RewardLabel :reward="signEntries"/>
      <button class="gold" @click="signEntries=undefined">收下</button>
    </ChoicePanel>
    <ChoicePanel v-if="isConfirmingDay" title="下一天" confirm-label="确认换日" @close="isConfirmingDay=false" @confirm="advanceDay">
      <p v-if="!current.signed && current.signReward" class="warning">今天还没签到, 换日后将错过奖励.</p>
      <p>进入第 {{ current.day + 1 }} 天后, 体力将重置为 120, 商店会刷新. 确定继续吗?</p>
    </ChoicePanel>
    <GuidePanel v-if="isGuideOpen" :current="current" :type="100" :team-index="1" @apply="applyGuide" @close="isGuideOpen=false"/>
    <ChoicePanel v-if="isGmOpen" title="Gm" @close="isGmOpen=false">
      <GmPanel is-expanded :busy="busy" :output="gmOutput" @execute="executeGmAsync"/>
    </ChoicePanel>
    <article v-if="tab === '主城'" class="home">
      <div class="daily">
        <button :class="{available:!current.signed && current.signReward}" :disabled="busy || current.signed || !current.signReward" aria-haspopup="dialog" @click="signInAsync">{{ current.signed ? '已签到' : '领取签到' }}</button>
        <button :disabled="busy" aria-haspopup="dialog" @click="isConfirmingDay=true">下一天</button>
      </div>
      <h2>冒险队 · {{ current.unitCount }} 人</h2>
      <div class="portraits">
        <DetailIcon v-for="hero in current.units.slice(0,5)" :key="hero.id" kind="units" :id="hero.templateId">
          <template #icon><HeroCard is-compact :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level"/></template>
          Lv.{{ hero.level }} · {{ hero.star }}★ · 战力 {{ hero.power }}
        </DetailIcon>
      </div>

      <p>主线第 {{ current.tower.Level }} 层</p>
      <button class="gold" :disabled="busy" @click="open('副本')">出发冒险</button>
    </article>
    <article v-else ref="workshop" class="workshop" :class="{composing:tab==='合成', forming:isForming || tab==='布阵'}">

      <DungeonPanel v-if="tab === '副本'" :current="current" :is-forming="isForming" :busy="busy"
        @sync="game.current.value = $event" @loading="busy = $event" @formation="open('副本',true)" @roster="applyOperationAsync($event)" />
      <InventoryPanel v-else-if="tab === '背包'" :busy="busy" :current="current" @change="applyOperationAsync" />
      <RosterPanel v-else :has-seen-switch-hint="hasSeenSwitchHint" @hint-shown="hasSeenSwitchHint=true" :current="current" :tab="tab" :busy="busy" :draw="draw" @dismiss="draw = undefined"
        @clear="clear" @shop="applyOperationAsync" @inventory="applyOperationAsync" @roster="applyOperationAsync($event)" />
    </article>
    <nav aria-label="主城功能">
      <button v-if="isForming" :disabled="busy" @click="open('副本')">返回关卡</button>
      <button v-for="label in isForming ? [] : TABS" :key="label" :aria-pressed="tab === label" :class="{gold:tab===label}" :disabled="busy || tab===label" @click="open(label)">{{ label }}</button>
    </nav>
  </div>
</template>

<style scoped>
.warning { color:#9a3017; font-weight:bold }
.city { width:min(500px,100%); height:100dvh; margin:auto; display:grid; grid-template-rows:auto minmax(0,1fr) auto; gap:9px; padding:4px 6px max(6px,env(safe-area-inset-bottom)) }
header,nav { border-radius:14px; padding:5px; gap:4px; width:100%; height:auto }
header>button,nav button,.daily button { flex:none; font-size:14px; padding:8px 6px }
.tools { display:grid; gap:2px }
.tools button { font-size:13px; padding:5px }
.status { flex:1; min-width:0; display:flex; flex-wrap:wrap; justify-content:space-evenly; gap:2px 5px; align-items:center; box-shadow:none; text-shadow:none; background:#17322ded; color:#ffefc9; border:1px solid #e1b770; padding:4px; font-size:13px; font-weight:normal }
.status span { display:inline-flex; align-items:center; white-space:nowrap; width:auto; font-weight:inherit }
.status .identity { width:100%; justify-content:center; gap:10px }
.identity b { color:#ffdc70; overflow:hidden; text-overflow:ellipsis }
article { padding:10px 12px; border-width:5px; border-radius:16px; overflow:auto; overscroll-behavior:contain; min-width:0 }
.composing,.forming { overflow:hidden }
.forming > :deep(fieldset) { height:100%; min-height:0; display:flex; flex-direction:column }
.forming > :deep(fieldset > *) { flex-shrink:0 }
.composing :deep(fieldset) { height:100%; min-height:0 }
.home { text-align:center; display:flex; flex-direction:column; align-items:center; gap:12px }
.daily,.portraits { display:flex; align-items:center; justify-content:space-between; gap:6px }
.daily { width:100% }
.available { position:relative }
.available::after { content:""; position:absolute; right:-4px; top:-4px; width:9px; height:9px; background:#dc3c25; border:1px solid #fff1c0; border-radius:50% }
.home h2 { margin:auto 0 0 }
.home p { font-weight:bold; color:#855024; margin:8px 0 }
.home .gold { flex:none; width:min(80%,300px); margin-bottom:auto }
.portraits { justify-content:center; flex-wrap:wrap }
nav { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)) }
nav button { min-height:40px }
nav button:first-child { grid-row:span 2; height:100% }
nav:has(:only-child) { grid-template-columns:1fr }
nav button[aria-pressed=true] { opacity:1; filter:none }
@media(max-width:370px) {
  header>button,.status { font-size:12px; padding-inline:3px }
  article { padding:8px }
}
@media(max-height:730px) {
  .city { gap:6px }
  nav button { min-height:34px; padding-block:5px }
  article { padding-block:6px }
}
</style>

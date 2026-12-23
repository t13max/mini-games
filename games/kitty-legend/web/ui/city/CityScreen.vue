<script setup lang="ts">
import type {DungeonTemplate} from '../../../gameplay/template/Templates.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import {DailyManager} from '../../../gameplay/daily/DailyManager.ts'
import {defineAsyncComponent, ref} from 'vue'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {useSaveSelection} from '../menu/useSaveSelection.ts'
import DetailIcon from '../components/DetailIcon.vue'
import {formatAmount} from '../components/formatAmount.ts'
import GmPanel from '../debug/GmPanel.vue'
import HeroCard from '../components/HeroCard.vue'
import RewardLabel from '../components/RewardLabel.vue'
import ItemIcon from '../components/ItemIcon.vue'
import InventoryPanel from './InventoryPanel.vue'
import RosterPanel from './RosterPanel.vue'

const DungeonPanel = defineAsyncComponent(() => import('../dungeon/DungeonPanel.vue'))
const props = defineProps<{game: ReturnType<typeof useSaveSelection>; current: GameOverview}>()
const {busy, draw, notice, message, applyOperationAsync} = props.game
const tabs = ['养成', '装备', '召唤', '布阵', '合成', '商店', '背包', '副本'] as const
const tab = ref<(typeof tabs)[number] | '主城'>('主城')
const battleDungeon = ref<DungeonTemplate>()

const hasSeenSwitchHint = ref(false)
const resourceClicks = ref(0)
const isGmOpen = ref(false)
const {gmOutput, executeGmAsync} = props.game
const rewardId = ref<number>()
async function signInAsync() {
    const id = props.current.signRewardId
    await applyOperationAsync(() => DailyManager.inst().signIn(), false)
    if (!message.value) {
        rewardId.value = id
        notice.value = ''
    }
}
async function saveFormationAsync(operation: Parameters<typeof applyOperationAsync>[0]) {
    await applyOperationAsync(operation)
    if (!message.value) open('副本')
}
function clear() {
    draw.value = undefined
    notice.value = message.value = ''
}

function advanceDay() {
    const {signed, signReward, day} = props.current
    const warning = !signed && signReward !== undefined ? '今天还没签到, 换日后将错过奖励. ' : ''
    if (window.confirm(warning + '进入第 ' + (day + 1) + ' 天后, 体力将重置为 120, 商店会刷新. 确定继续吗?')) {
        void applyOperationAsync(() => DailyManager.inst().advanceDay())
    }
}

function open(target: typeof tab.value, dungeon?: DungeonTemplate) {
    clear()
    battleDungeon.value = dungeon
    tab.value = target
    window.scrollTo(0, 0)
}
</script>

<template>
  <div class="city" :aria-busy="busy">
    <button class="status" aria-label="资源栏" @click="resourceClicks++">
      <strong>{{ current.name }}</strong>
      <span>第 {{ current.day }} 天</span>
      <span>体力 {{ current.stamina }}</span>
      <span>战力 {{ current.power }}</span>
      <span v-for="id in [10001,10015]" :key="id" :aria-label="id === 10001 ? '金币' : '钻石'"><ItemIcon :id="id"/>{{ formatAmount(current.items.find(row=>row.id===id)?.count ?? 0) }}</span>
      <small>{{ busy ? '保存中...' : '自动保存' }}</small>
    </button>
    <ChoicePanel v-if="isGmOpen" title="Gm" @close="isGmOpen=false">
      <GmPanel is-expanded :busy="busy" :output="gmOutput" @execute="executeGmAsync"/>
      <p v-if="message" role="alert">{{ message }}</p>
    </ChoicePanel>
      <div class="daily">
        <div><b>第 {{ current.day }} 天</b><br><RewardLabel v-if="current.signRewardId" :id="current.signRewardId"/><small v-else>今日无签到奖励</small></div>
        <button v-if="resourceClicks>=5" :disabled="busy" @click="clear();isGmOpen=true">Gm</button>
        <button :disabled="busy || current.signed || !current.signReward" @click="signInAsync">{{ current.signed ? '已签到' : '领取签到' }}</button>
        <button :disabled="busy" @click="advanceDay">下一天</button>
      </div>
    <ChoicePanel v-if="rewardId" title="签到奖励" @close="rewardId=undefined"><RewardLabel :id="rewardId"/></ChoicePanel>
    <article v-if="tab === '主城'" class="home">
      <h1>主城</h1>
      <h2>冒险队 · {{ current.unitCount }} 人</h2>
      <div class="portraits">
        <DetailIcon v-for="hero in current.units.slice(0,5)" :key="hero.id" kind="units" :id="hero.templateId">
          <template #icon><HeroCard is-compact :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level"/></template>
          Lv.{{ hero.level }} · {{ hero.star }}★ · 战力 {{ hero.power }}
        </DetailIcon>
      </div>

      <p>主线第 {{ current.tower.Level }} 层</p>
      <button class="gold" :disabled="busy" @click="open('副本')">出发冒险</button>
      <div class="grid">
        <button v-for="label in tabs" :key="label" :disabled="busy" @click="open(label)">{{ label }}</button>
      </div>
    </article>
    <article v-else class="workshop">
      <div class="heading">
        <button :disabled="busy" @click="open('主城')">返回主城</button>
        <strong>{{ battleDungeon ? '战前布阵' : tab }}</strong>
        <button v-if="battleDungeon" :disabled="busy" @click="open('副本')">返回关卡</button>
      </div>
      <div v-if="!battleDungeon" class="grid">
        <button v-for="label in tabs" :key="label" :aria-pressed="tab === label" :disabled="busy || tab === label" @click="open(label)">{{ label }}</button>
      </div>
      <DungeonPanel v-if="tab === '副本' || battleDungeon" v-show="tab === '副本'" :current="current"
        @sync="game.current.value = $event" @loading="busy = $event" @formation="open('布阵', $event)" />
      <InventoryPanel v-if="tab === '背包'" :busy="busy" :current="current" @change="applyOperationAsync" />
      <RosterPanel v-else-if="tab !== '副本'" :has-seen-switch-hint="hasSeenSwitchHint" @hint-shown="hasSeenSwitchHint=true" :current="current" :tab="tab" :battle-dungeon="battleDungeon" :busy="busy" :draw="draw" @dismiss="draw = undefined"
        @clear="clear" @shop="applyOperationAsync" @inventory="applyOperationAsync" @roster="battleDungeon ? saveFormationAsync($event) : applyOperationAsync($event)" />
    </article>
  </div>
</template>

<style scoped>
.daily { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:6px; margin:0 0 12px; background:#fff3d5; border:1px solid #d4ad6b; padding:10px; border-radius:14px; font-size:13px }
.daily div { flex:1 0 110px }
.daily button { flex:none; padding:8px; font-size:13px }
.city { width:min(680px,95%); margin:24px auto 40px }
.status,.heading,.portraits { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:12px }
.status span { display:inline-flex; align-items:center; white-space:nowrap }
.status { width:100%; touch-action:manipulation; box-shadow:none; text-shadow:none; font-weight:normal; background:#17322ded; color:#ffefc9; border-radius:16px; padding:14px; margin-bottom:6px; border:2px solid #e1b770; font-size:15px; overflow-wrap:anywhere }
.status strong { color:#ffdc70 }
.status small { color:#b4eabc }
.home { margin:clamp(20px,4vh,60px) auto 0; max-width:510px; text-align:center }
.home p { font-weight:bold; color:#855024 }
.grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:6px; margin:14px 0 }
.heading { justify-content:space-between; font-size:20px }
.heading button,.workshop .grid button { flex:none; font-size:14px; padding:9px }
.portraits { gap:6px }
@media(max-width:480px) {
  .status { font-size:13px; gap:8px }
  .workshop { padding-inline:14px }
  .home .grid button { font-size:14px }
}
</style>

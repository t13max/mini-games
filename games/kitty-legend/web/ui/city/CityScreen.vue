<script setup lang="ts">
import {defineAsyncComponent, ref} from 'vue'
import type {GameOverview} from '../../../core/GameSession.ts'
import type {useSaveSelection} from '../menu/useSaveSelection.ts'
import UnitPortrait from '../components/UnitPortrait.vue'
import InventoryPanel from './InventoryPanel.vue'
import RosterPanel from './RosterPanel.vue'

const DungeonPanel = defineAsyncComponent(() => import('../dungeon/DungeonPanel.vue'))
const props = defineProps<{game: ReturnType<typeof useSaveSelection>; current: GameOverview}>()
const {busy, notice, message, changeInventoryAsync, changeShopAsync, changeRosterAsync} = props.game
const tabs = ['养成', '装备', '召唤', '布阵', '合成', '商店', '背包', '副本'] as const
const tab = ref<(typeof tabs)[number] | '主城'>('主城')
const formationType = ref<number>()

function clear() {
    notice.value = message.value = ''
}

function open(target: typeof tab.value, type?: number) {
    clear()
    formationType.value = type
    tab.value = target
    window.scrollTo(0, 0)
}
</script>

<template>
  <div class="city">
    <div class="status">
      <strong>{{ current.name }}</strong>
      <span>第 {{ current.day }} 天</span>
      <span>体力 {{ current.stamina }}</span>
      <span>战力 {{ current.power }}</span>
      <small>{{ busy ? '保存中...' : '自动保存' }}</small>
    </div>
    <article v-if="tab === '主城'" class="home">
      <h1>主城</h1>
      <h2>冒险队 · {{ current.unitCount }} 人</h2>
      <div class="portraits">
        <UnitPortrait v-for="hero in current.units.slice(0,5)" :key="hero.id" :id="hero.templateId" :size="48"/>
      </div>
      <p>主线第 {{ current.tower.Level }} 层</p>
      <button class="gold" @click="open('副本')">出发冒险</button>
      <div class="grid">
        <button v-for="label in tabs" :key="label" @click="open(label)">{{ label }}</button>
      </div>
    </article>
    <article v-else class="workshop">
      <div class="heading">
        <button :disabled="busy" @click="open('主城')">返回主城</button>
        <strong>{{ tab }}</strong>
        <button v-if="formationType" :disabled="busy" @click="open('副本')">返回关卡</button>
      </div>
      <div class="grid">
        <button v-for="label in tabs" :key="label" :aria-pressed="tab === label" :disabled="busy || tab === label" @click="open(label)">{{ label }}</button>
      </div>
      <DungeonPanel v-if="tab === '副本' || formationType" v-show="tab === '副本'" :current="current"
        @sync="game.current.value = $event" @loading="busy = $event" @formation="open('布阵', $event)" />
      <InventoryPanel v-if="tab === '背包'" :busy="busy" :current="current" @change="changeInventoryAsync" />
      <RosterPanel v-else-if="tab !== '副本'" :current="current" :tab="tab" :formation-type="formationType" :busy="busy" :notice="notice"
        @clear="clear" @shop="changeShopAsync" @inventory="changeInventoryAsync" @roster="changeRosterAsync" />
    </article>
  </div>
</template>

<style scoped>
.city { width:min(680px,95%); margin:24px auto 40px }
.status,.heading,.portraits { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:12px }
.status { background:#17322ded; color:#ffefc9; border-radius:16px; padding:14px; margin-bottom:20px; border:2px solid #e1b770; font-size:15px; overflow-wrap:anywhere }
.status strong { color:#ffdc70 }
.status small { color:#b4eabc }
.home { margin:clamp(30px,10vh,120px) auto 0; max-width:510px; text-align:center }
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

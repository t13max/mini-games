<script setup lang="ts">
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import type {DungeonTemplate} from '../../../gameplay/template/Templates.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import OptionPanel from '../components/OptionPanel.vue'
import {PlayerManager, type GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import {DungeonManager} from '../../../gameplay/dungeon/DungeonManager.ts'
import {TowerManager} from '../../../gameplay/tower/TowerManager.ts'
import {AdventureText} from '../../../presentation/AdventureText.ts'
import type {Result} from '../../../gameplay/defines/Result.ts'
import type {RewardResp} from '../../../gameplay/contracts/RewardContracts.ts'
import {computed, defineAsyncComponent, ref, shallowRef, watch} from 'vue'
import type {BattleInfo} from '../../../gameplay/contracts/DungeonContracts.ts'
import RewardLabel from '../components/RewardLabel.vue'
import TipsPanel from '../components/TipsPanel.vue'
import DetailIcon from '../components/DetailIcon.vue'
import {withSaveAsync} from '../../storage/SaveStorage.ts'

const props = defineProps<{current: GameOverview}>()
const emit = defineEmits<{
    sync: [summary: typeof props.current]
    loading: [value: boolean]
    formation: [dungeon: DungeonTemplate]
}>()
const CombatScreen = defineAsyncComponent(() => import('../combat/CombatScreen.vue'))
const tables = TemplateManager.inst().tables
const settlement = shallowRef<{title: string; reward: RewardResp}>()
const battleIndex = ref<number>()
function finishBattle() {
    const next = battleIndex.value === undefined ? undefined : battleIndex.value + 1
    if (next !== undefined && result.value?.battles[next]) {
        battleIndex.value = next
        replay.value = result.value.battles[next]
        return
    }
    battleIndex.value = undefined
    replay.value = undefined
}

function continueAdventure() {
    const won = result.value?.won
    result.value = undefined
    challenge.value = undefined
    if (won && type.value === 100) selectLevel()
    else if (won && settlement.value) {
        const next = levels.value.find(row => row.Level === dungeon.value!.Level + 1)
        if (next && next.Level <= (progress.value?.UnlockedLevel ?? 1)) id.value = next.Id
    }
}

const types = [...new Set(tables.DungeonTemplate.map(row => row.Type))]
const type = ref(types.includes(100) ? 100 : types[0])
const levels = computed(() => tables.DungeonTemplate.filter(row => row.Type === type.value))
const id = ref(levels.value[0]?.Id)
const dungeon = computed(() => levels.value.find(row => row.Id === id.value))
const progress = computed(() => props.current.dungeons[type.value!])
const node = computed(() => tables.TowerNodeTemplate.find(row => row.DungeonId === id.value))
const tower = computed(() => props.current.tower)
const finished = computed(() => !tables.TowerTemplate.some(row => row.Level === tower.value.Level))
const selected = computed(() => node.value && tower.value.NodeIds.includes(node.value.Id))
const best = computed(() => progress.value?.BestDurationMap[id.value!])
const count = ref(1)
const result = shallowRef<{won: boolean; battles: BattleInfo[]; message: string}>()
const replay = shallowRef<BattleInfo>()
const challenge = shallowRef<ReturnType<DungeonManager['describeChallenge']>>()
const error = ref('')
const loading = ref(false)
const labels: Record<string, string> = {coin: '金币', exp: '经验', material: '材料', equip: '装备', accessory: '饰品'}

function typeName(value: number) {
    const desc = tables.DungeonTemplate.find(row => row.Type === value)!.Desc
    return value === 100 ? '主线塔' : (labels[desc.split(' ')[0]!] ?? '副本')
}

const lockReason = computed(() => {
    const row = dungeon.value
    if (!row || type.value === 100) return ''
    if (row.RequiredTowerLevel >= props.current.towerLevel) return '需先通关主线第 ' + row.RequiredTowerLevel + ' 层'
    if (row.Level > (progress.value?.UnlockedLevel ?? 1)) return '需先通关上一层'
    return ''
})
function teamNames(index: number) {
    const team = props.current.teams.find(row => row.type === type.value && row.index === index)
    return (
        team &&
        Object.values(team.positions)
            .map(id => props.current.units.find(unit => unit.id === id)?.name)
            .join(' / ')
    )
}

function selectLevel() {
    const route = tables.TowerNodeTemplate.find(row => row.Id === tower.value.NodeIds[0])
    id.value =
        type.value === 100
            ? (route?.DungeonId ?? levels.value.find(row => row.Level === tower.value.Level)?.Id ?? levels.value[0]?.Id)
            : levels.value[0]?.Id
}
watch(type, selectLevel, {immediate: true})
watch(loading, value => emit('loading', value), {flush: 'sync'})
watch(id, () => {
    result.value = challenge.value = undefined
    error.value = ''
    count.value = 1
})

async function runAsync<T extends Result<unknown>>(execute: () => T, show: (action: T) => void) {
    if (loading.value) return
    loading.value = true
    settlement.value = undefined
    error.value = ''
    result.value = undefined
    try {
        const {action, summary} = await withSaveAsync(props.current.name, () => {
            const action = execute()
            return {action, summary: PlayerManager.inst().getGameOverview()}
        })
        if (!action.success) {
            error.value = action.message
            return
        }
        emit('sync', summary!)
        show(action)
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '无法完成挑战'
    } finally {
        loading.value = false
    }
}

async function generateAsync() {
    await runAsync(
        () => TowerManager.inst().generateLevel(),
        action => {
            if (action.success)
                id.value = tables.TowerNodeTemplate.find(row => row.Id === action.data.NodeIds[0])?.DungeonId
        }
    )
}

async function sweepAsync(dungeonId: number) {
    await runAsync(
        () => DungeonManager.inst().sweep({dungeonId, count: count.value}),
        action => {
            if (action.success)
                result.value = {battles: [], won: true, message: AdventureText.sweep(action.data, action.rewards)}
        }
    )
}

async function fightAsync(dungeonId: number, nodeId?: number) {
    const level = nodeId === undefined ? undefined : tower.value.Level
    await runAsync(
        () =>
            nodeId === undefined ? DungeonManager.inst().run({dungeonId}) : TowerManager.inst().runCurrent({nodeId}),
        action => {
            if (!action.success) return
            const title = nodeId === undefined ? '副本结算' : action.battles.length ? '塔战斗结算' : '塔节点奖励'
            settlement.value = {title, reward: action.data.Reward}
            const won = action.data.Series.PlayerWon
            result.value = {won, battles: action.battles, message: AdventureText.battle(action, won, level)}
            if (action.battles.length) {
                battleIndex.value = 0
                replay.value = action.battles[0]
            }
        }
    )
}

async function previewAsync() {
    const dungeonId = id.value
    if (!dungeonId || loading.value) return
    loading.value = true
    error.value = ''
    try {
        const preview = await withSaveAsync(props.current.name, () =>
            node.value
                ? TowerManager.inst().getChallenge({nodeId: node.value.Id})
                : DungeonManager.inst().getChallenge({dungeonId})
        )
        if (!preview.success) error.value = preview.message
        else challenge.value = DungeonManager.inst().describeChallenge(preview.data, tables)
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '无法读取敌阵'
    } finally {
        loading.value = false
    }
}
</script>

<template>
  <div v-if="dungeon" role="region" aria-label="副本敌阵">
    <template v-if="!result">
      <OptionPanel v-model="type" title="副本玩法" :disabled="loading" :options="types.map(id=>({id,name:typeName(id)+' · 玩法 '+id}))"/>
      <div v-if="type === 100" class="routes">
        <b>{{ finished ? '主线已通关' : '主线第 ' + tower.Level + ' 层' }}</b>
        <button v-if="!finished && !tower.NodeIds.length" class="gold" :disabled="loading" @click="generateAsync()">生成当前路线</button>
        <button v-for="(route, i) in tower.NodeIds" :key="route" :disabled="loading" :aria-pressed="node?.Id === route"
          @click="id = tables.TowerNodeTemplate.find(row => row.Id === route)?.DungeonId">路线 {{ i + 1 }}</button>
      </div>
      <p v-if="type === 100 && !finished && !tower.NodeIds.length">生成路线后, 选择一条路线查看敌阵和奖励. 出战前可在布阵中查看队伍.</p>
      <template v-if="type !== 100 || selected">
        <OptionPanel v-if="type!==100" v-model="id" title="副本关卡" :disabled="loading" :options="levels.map(row=>({id:row.Id,name:'第 '+row.Level+' 层'}))"/>
        <div class="summary">{{ dungeon.BattleCount }} 场 · 每队最多 {{ dungeon.FormationLimit }} 人 · 挑战消耗 {{ dungeon.StaminaCost }} 体力</div>
        <p v-if="node?.RewardId || dungeon.RewardId">通关奖励　<RewardLabel :id="node?.RewardId ?? dungeon.RewardId"/></p>
        <p v-if="(node?.FirstClearRewardId || dungeon.FirstClearRewardId) && (node ? !tower.FirstClearedNodeIds.includes(node.Id) : best === undefined)">
          首次通关　<RewardLabel :id="node?.FirstClearRewardId ?? dungeon.FirstClearRewardId"/>
        </p>
        <p v-if="best !== undefined">通关 {{ progress?.ClearCountMap[dungeon.Id] }} 次 · 最快 {{ best.toFixed(2) }} 秒</p>
        <div v-for="index in dungeon.BattleCount" :key="index" class="team">
          <b>第 {{ index }} 队</b>
          <span>{{ teamNames(index) || '尚未布阵' }}</span>
        </div>
        <button :disabled="loading" @click="emit('formation', dungeon)">战前布阵</button>
        <div class="routes">
          <button v-if="node" class="gold" :disabled="loading" @click="fightAsync(dungeon.Id, node.Id)">挑战主线</button>
          <button v-else :disabled="loading || !!lockReason"
            @click="fightAsync(dungeon.Id)">挑战副本</button>
          <strong v-if="lockReason">{{ lockReason }}</strong>
          <template v-if="best !== undefined && !node">
            <input v-model.number="count" type="number" min="1" aria-label="扫荡次数">
            <button :disabled="loading || !Number.isInteger(count) || count < 1" @click="sweepAsync(dungeon.Id)">扫荡 · {{ count * dungeon.StaminaCost }} 体力</button>
          </template>
        </div>
        <button :disabled="loading || (!!node && !selected)" @click="previewAsync">预览固定敌阵</button>
        <small>首次预览会保存敌阵，不消耗体力。</small>
        <ChoicePanel v-if="challenge" title="固定敌阵" @close="challenge=undefined">
          <div v-for="row in challenge" :key="row.index" class="enemy">
            <b>第 {{ row.index }} 场 · {{ row.theme }}</b>
            <small>编组 #{{ row.groupId }} · 等级 {{ row.rate }}%</small>
            <div class="monster" v-for="(monster, index) in row.monsters" :key="index">
              <span>{{ monster.name }}</span><span>Lv.{{ monster.level }}</span>
            </div>
          </div>
        </ChoicePanel>
      </template>
      <TipsPanel is-single-line :message="error"/>
    </template>
    <div v-else-if="!replay" class="enemy" role="status">
      <h2 v-if="settlement">{{ settlement.title }} · {{ result.won ? '胜利' : '落败' }}</h2>
      <div v-for="item in settlement?.reward.Items" :key="item.ItemId"><DetailIcon :id="item.ItemId"><template #label>×{{ item.Count }}</template></DetailIcon></div>
      <b>{{ result.message }}</b>
      <button v-for="(battle, i) in result.battles" :key="i" @click="replay = battle">
        回放第 {{ i + 1 }} 场 · {{ battle.result.Timeout ? '超时' : battle.result.PlayerWon ? '胜利' : '落败' }} · {{ battle.result.Duration.toFixed(2) }} 秒
      </button>
      <button class="gold" @click="continueAdventure">继续冒险</button>
    </div>
    <CombatScreen v-if="replay" :key="battleIndex" :battle="replay" :stage="battleIndex === undefined ? undefined : battleIndex + 1"
      :has-next="battleIndex !== undefined && !!result?.battles[battleIndex + 1]" @close="finishBattle" />
  </div>
</template>

<style scoped>
.routes { display:flex; align-items:center; gap:6px; margin:5px 0; flex-wrap:wrap }
.routes b { font-size:14px }
.routes button { width:auto; min-width:66px }
.routes input { width:55px; padding:8px; border:1px solid #bc8b52; border-radius:7px }
.team { display:flex; gap:12px; font-size:14px; margin:5px 0; line-height:1.6 }
.team b { flex:none }
.enemy button { margin-top:8px }
button:disabled { opacity:.55; cursor:default }
button { width:100%; padding:7px; font-size:14px }
.summary { padding:10px; border-radius:9px; background:#613821; color:#ffe1a1; font-size:14px }
p,.monster { font-size:14px; line-height:1.6; margin:7px 0 }
small { display:block; margin:6px 0; color:#744527 }
.enemy { background:#fff6dc; border:1px solid #c39357; border-radius:10px; margin:10px 0; padding:10px }
.monster { display:flex; justify-content:space-between; gap:6px; border-top:1px solid #e6c799; padding-top:4px }
.monster span:last-child { flex:none }
</style>

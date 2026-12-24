<script setup lang="ts">
import {dungeonName, firstEmptyTeam} from './dungeonDisplay.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import BattleFormationPanel from './BattleFormationPanel.vue'
import EnemyLineup from './EnemyLineup.vue'
import type {FailureMessage} from '../components/failureMessage.ts'
import ChoicePanel from '../components/ChoicePanel.vue'
import QuantityInput from '../components/QuantityInput.vue'
import {TowerNodeType} from '../../../gameplay/defines/Enums.ts'
import TeamButtons from '../components/TeamButtons.vue'
import HeroCard from '../components/HeroCard.vue'
import HelpButton from '../components/HelpButton.vue'
import OptionPanel from '../components/OptionPanel.vue'
import {PlayerManager, type GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import {DungeonManager} from '../../../gameplay/dungeon/DungeonManager.ts'
import {TowerManager} from '../../../gameplay/tower/TowerManager.ts'
import {describeReward} from '../../../gameplay/reward/RewardManager.ts'
import {AdventureText} from '../../../gameplay/dungeon/AdventureText.ts'
import type {Result} from '../../../gameplay/defines/Result.ts'
import type {RewardResp} from '../../../gameplay/contracts/RewardContracts.ts'
import {onUnmounted, computed, defineAsyncComponent, ref, shallowRef, watch} from 'vue'
import type {CombatSeries} from '../../../gameplay/combat/CombatSeriesManager.ts'
import type {BattleInfo} from '../../../gameplay/contracts/DungeonContracts.ts'
import RewardLabel from '../components/RewardLabel.vue'
import TipsPanel from '../components/TipsPanel.vue'
import DetailIcon from '../components/DetailIcon.vue'
import {withSaveAsync} from '../../storage/SaveStorage.ts'

const props = defineProps<{current: GameOverview; isForming: boolean; busy: boolean}>()
const emit = defineEmits<{
    sync: [summary: typeof props.current]
    loading: [value: boolean]
    formation: []
    roster: [req: GameOperation]
}>()
const CombatScreen = defineAsyncComponent(() => import('../combat/CombatScreen.vue'))
const tables = TemplateManager.inst().tables
const settlement = shallowRef<{title: string; reward: RewardResp}>()
const live = shallowRef<ReturnType<CombatSeries['next']>>()
const stage = ref(0)
const hasNext = ref(false)
let resume: ((completed: boolean) => void) | undefined
let isDisposed = false
function finishBattle(completed = false) {
    replay.value = undefined
    live.value = undefined
    resume?.(completed)
    resume = undefined
}
onUnmounted(() => {
    isDisposed = true
    finishBattle()
})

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
const team = ref(1)
watch(
    id,
    () => {
        team.value = 1
    },
    {immediate: true}
)
const allies = computed(() => {
    const row = props.current.teams.find(entry => entry.type === type.value && entry.index === team.value)
    return Array.from({length: dungeon.value!.FormationLimit}, (_, i) =>
        props.current.units.find(unit => unit.id === row?.positions[i])
    )
})
function openFormation(index: number) {
    team.value = index
    emit('formation')
}
const progress = computed(() => props.current.dungeons[type.value!])
const node = computed(() => tables.TowerNodeTemplate.find(row => row.DungeonId === id.value))
const tower = computed(() => props.current.tower)
const routes = computed(() =>
    tower.value.NodeIds.map(nodeId => {
        const route = tables.TowerNodeTemplate.find(row => row.Id === nodeId)!
        return {nodeId, dungeonId: route.DungeonId, bonus: describeReward(tables, route.RewardId)}
    })
)
const finished = computed(() => !tables.TowerTemplate.some(row => row.Level === tower.value.Level))
const selected = computed(() => node.value && tower.value.NodeIds.includes(node.value.Id))
const best = computed(() => progress.value?.BestDurationMap[id.value!])
const count = ref(1)
const isChoosingCount = ref(false)
const sweepLimit = computed(() =>
    dungeon.value?.StaminaCost ? Math.floor(props.current.stamina / dungeon.value.StaminaCost) : 0
)
watch(sweepLimit, limit => {
    count.value = Math.max(1, Math.min(count.value, limit))
})
const sweepCost = computed(() => {
    if (Number.isSafeInteger(count.value) && count.value >= 1 && count.value <= sweepLimit.value)
        return count.value * dungeon.value!.StaminaCost
})
const result = shallowRef<{won: boolean; battles: BattleInfo[]; message: string}>()
const replay = shallowRef<BattleInfo>()
const challenge = shallowRef<ReturnType<DungeonManager['describeChallenge']>>()
const enemy = computed(() => challenge.value?.find(row => row.index === team.value))
const openingHint = computed(() => {
    if (type.value !== 100 || tower.value.Level > 5) return ''
    if (props.current.units.length < allies.value.length)
        return props.current.items.some(item => item.id === 10002 && item.count >= 10)
            ? '去召唤十连, 补充角色.'
            : '先去召唤补充角色.'
    if (tower.value.Level > 2 && props.current.stamina >= 6) return '经验本已解锁, 通关后可扫荡获取经验胶囊.'
    return ''
})
const error = ref<FailureMessage>('')
const loading = ref(false)

const lockReason = computed(() => {
    const row = dungeon.value
    if (!row || type.value === 100) return ''
    if (row.RequiredTowerLevel >= props.current.towerLevel) return '需先通关主线第 ' + row.RequiredTowerLevel + ' 层'
    if (row.Level > (progress.value?.UnlockedLevel ?? 1)) return '需先通关上一层'
    return ''
})
const isBattle = computed(() => !node.value || node.value.Type === TowerNodeType.Battle)
const firstReward = computed(() =>
    node.value
        ? tower.value.FirstClearedNodeIds.includes(node.value.Id)
            ? 0
            : node.value.FirstClearRewardId
        : best.value === undefined
          ? dungeon.value?.FirstClearRewardId
          : 0
)
const missingTeam = computed(() =>
    dungeon.value && isBattle.value ? firstEmptyTeam(props.current.teams, dungeon.value) : undefined
)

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
    isChoosingCount.value = false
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
            error.value = action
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
    if (loading.value) return
    if (nodeId !== undefined && !isBattle.value) {
        await runAsync(
            () => TowerManager.inst().runCurrent({nodeId}),
            action => {
                if (!action.success) return
                settlement.value = {title: '塔节点奖励', reward: action.data.Reward}
                result.value = {won: true, battles: [], message: AdventureText.battle(action, true, level)}
            }
        )
        return
    }
    loading.value = true
    error.value = ''
    settlement.value = undefined
    stage.value = 0
    const name = props.current.name
    try {
        const prepared = await withSaveAsync(name, () =>
            nodeId === undefined ? DungeonManager.inst().begin({dungeonId}) : TowerManager.inst().begin({nodeId})
        )
        if (isDisposed) return
        if (!prepared.success) {
            error.value = prepared
            return
        }
        const {series, complete} = prepared.data
        while (!series.finished) {
            stage.value++
            hasNext.value = series.hasNext
            const encounter = series.next()
            live.value = encounter
            const completed = await new Promise<boolean>(resolve => {
                resume = resolve
            })
            if (!completed || isDisposed) {
                encounter.context.stop()
                return
            }
            series.collect()
        }
        const {action, summary} = await withSaveAsync(name, () => {
            const action = complete()
            return {action, summary: PlayerManager.inst().getGameOverview()}
        })
        if (!action.success) {
            error.value = action
            return
        }
        emit('sync', summary!)
        settlement.value = {title: nodeId === undefined ? '副本结算' : '塔战斗结算', reward: action.data.Reward}
        const won = action.data.Series.PlayerWon
        result.value = {won, battles: action.battles, message: AdventureText.battle(action, won, level)}
    } catch (cause) {
        console.error('CombatFailed', {dungeonId, nodeId, stage: stage.value, cause})
        error.value = cause instanceof Error ? cause.message : '挑战失败'
    } finally {
        loading.value = false
    }
}

watch(
    [id, selected, isBattle, () => !!result.value],
    async () => {
        if (result.value) return
        if (type.value === 100 && !selected.value) {
            if (!finished.value && !tower.value.NodeIds.length) await generateAsync()
            return
        }
        if (!isBattle.value) return
        await previewAsync()
    },
    {immediate: true}
)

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
        if (!preview.success) error.value = preview
        else challenge.value = DungeonManager.inst().describeChallenge(preview.data, tables)
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : '无法读取敌阵'
    } finally {
        loading.value = false
    }
}
</script>

<template>
  <BattleFormationPanel v-if="dungeon && isForming" v-model:team="team" :current="current" :busy="busy" :dungeon="dungeon"
    :level="type===100 ? tower.Level : dungeon.Level" @roster="emit('roster',$event)">
    <EnemyLineup v-if="enemy" :limit="dungeon.FormationLimit" :enemy="enemy" :current="current" :type="dungeon.Type" @roster="emit('roster',$event)"/>
  </BattleFormationPanel>
  <div v-else-if="dungeon" role="region" aria-label="副本敌阵">
    <template v-if="!result">
      <div class="selectors">
        <OptionPanel v-model="type" title="副本玩法" :disabled="loading" :options="types.map(id=>({id,name:dungeonName(id,tables.DungeonTemplate)}))"/>
        <b v-if="type===100">{{ finished ? '主线已通关' : '第 ' + tower.Level + ' 层' }}</b>
        <OptionPanel v-else v-model="id" title="副本关卡" :disabled="loading" :options="levels.map(row=>({id:row.Id,name:'第 '+row.Level+' 层'}))"/>
        <HelpButton title="副本说明" text="选择路线或关卡后会保存敌阵, 不消耗体力. 数字按钮切换同一场的敌我阵容, 点击己方阵容进行布阵. 普通副本挑战失败也会扣除体力. 通关后可扫荡, 扫荡只发放普通奖励."/>
      </div>
      <div v-if="type === 100" class="routes">
        <button v-for="(route, i) in routes" :key="route.nodeId" :disabled="loading" :aria-pressed="node?.Id === route.nodeId"
          @click="id = route.dungeonId">路线 {{ i + 1 }}<span v-if="route.bonus" class="bonus">{{ route.bonus }}</span></button>
      </div>
      <template v-if="type !== 100 || selected">
        <div class="reward-row">
        <div class="rewards">
          <b>通关奖励</b>
          <RewardLabel v-if="node?.RewardId ?? dungeon.RewardId" :reward="node?.RewardId ?? dungeon.RewardId"/>
          <RewardLabel v-if="firstReward" :reward="firstReward" is-first/>
        </div>
          <TeamButtons v-if="isBattle" v-model="team" :count="dungeon.BattleCount"/>
        </div>
        <EnemyLineup v-if="enemy" :limit="dungeon.FormationLimit" :enemy="enemy" :current="current" :type="dungeon.Type" @roster="emit('roster',$event)"/>
        <button v-if="isBattle" class="allies" :aria-label="'己方阵容 第 '+team+' 队'" :disabled="loading" @click="openFormation(team)">
          己方
          <span v-for="(hero,index) in allies" :key="index">
            <HeroCard v-if="hero" is-compact :id="hero.templateId" :name="hero.name" :star="hero.star" :level="hero.level" :size="46"/>
            <template v-else>+</template>
          </span>
          ›
        </button>
        <p v-if="best !== undefined">通关 {{ progress?.ClearCountMap[dungeon.Id] }} 次 · 最快 {{ best.toFixed(2) }} 秒</p>
        <p v-if="isBattle && missingTeam">第 {{ missingTeam }} 队未布阵</p>
        <p v-if="lockReason">{{ lockReason }}</p>
        <div :class="node?'routes':'sweep'">
          <button class="gold" :disabled="loading || !!lockReason" :aria-label="isBattle?'开始挑战 · '+(node?0:dungeon.StaminaCost)+' 体力':'领取奖励'"
            @click="missingTeam ? openFormation(missingTeam) : fightAsync(dungeon.Id,node?.Id)">
            <template v-if="!node">挑战<span class="cost">{{ dungeon.StaminaCost }}</span></template>
            <template v-else>{{ isBattle ? '开始挑战 · 0 体力' : '领取奖励' }}</template>
          </button>
          <template v-if="!node">
            <button :disabled="loading || best===undefined || !!lockReason || sweepCost===undefined"
              :aria-label="sweepCost===undefined?'扫荡':'扫荡 · '+sweepCost+' 体力'" @click="sweepAsync(dungeon.Id)">
              扫荡<span v-if="sweepCost!==undefined" class="cost">{{ sweepCost }}</span>
            </button>
            <button class="times" aria-haspopup="dialog" :aria-label="'扫荡次数 '+count" :disabled="loading || best===undefined || !!lockReason || sweepLimit<1" @click="isChoosingCount=true">×{{ count }}</button>
            <ChoicePanel v-if="isChoosingCount" title="扫荡次数" @close="isChoosingCount=false">
              <div class="count-picker">
                <QuantityInput v-model="count" label="扫荡次数" all-label="MAX" :min="1" :max="sweepLimit"/>
                <span v-if="sweepCost!==undefined" class="cost">{{ sweepCost }}</span>
              </div>
            </ChoicePanel>
          </template>
        </div>
      </template>
      <p v-if="openingHint">{{ openingHint }}</p>
      <button v-if="error && type===100 && !finished && !tower.NodeIds.length" :disabled="loading" @click="generateAsync()">重试</button>
      <TipsPanel is-single-line :message="error"/>
    </template>
    <div v-else-if="!replay" class="settlement" role="status">
      <h2 v-if="settlement">{{ settlement.title }} · {{ result.won ? '胜利' : '落败' }}</h2>
      <div v-if="settlement?.reward.Items.length" class="loot">
        <div v-for="item in settlement.reward.Items" :key="item.ItemId"><DetailIcon :id="item.ItemId"><template #label>×{{ item.Count }}</template></DetailIcon></div>
      </div>
      <b>{{ result.message }}</b>
      <button v-for="(battle, i) in result.battles" :key="i" @click="replay = battle">
        回放第 {{ i + 1 }} 场 · {{ battle.result.Timeout ? '超时' : battle.result.PlayerWon ? '胜利' : '落败' }} · {{ battle.result.Duration.toFixed(2) }} 秒
      </button>
      <button class="gold" @click="continueAdventure">继续冒险</button>
    </div>
    <CombatScreen v-if="live" :key="stage" :live="live" :stage="stage" :has-next="hasNext" @close="finishBattle"/>
    <CombatScreen v-else-if="replay" :battle="replay" @close="finishBattle"/>
  </div>
</template>

<style scoped>
.routes { display:flex; align-items:center; gap:6px; margin:5px 0; flex-wrap:wrap }
.routes b { font-size:14px }
.bonus { display:block; margin-top:3px; font-size:12px }
.routes button { width:auto; min-width:66px }
.sweep { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto; align-items:center; gap:clamp(3px,1cqw,6px); margin:6px 0 }
.sweep>button { display:flex; align-items:center; justify-content:center; white-space:nowrap; padding:0; height:36px; font-size:clamp(12px,3.6cqw,15px) }
.sweep>.times { min-width:46px; padding:0 8px }
.count-picker { display:flex; align-items:center; justify-content:center; gap:10px; padding:8px 0 }
.cost { display:inline-flex; align-items:center; margin-left:3px; font-variant-numeric:tabular-nums }
.cost::before { content:''; width:.8em; height:1.1em; background:currentColor; clip-path:polygon(46% 0,97% 0,61% 40%,94% 40%,13% 100%,38% 56%,5% 56%) }
.selectors { display:grid; grid-template-columns:1fr 1fr auto; gap:8px; text-align:center; align-items:center }
.reward-row { display:flex; align-items:center; justify-content:space-between; gap:6px }
.allies { display:flex; justify-content:space-evenly; align-items:center; gap:3px; background:#265447; text-shadow:none; border-color:#173e39; box-shadow:inset 0 2px #47765d }
.allies>span { display:grid; place-items:center; width:min(46px,12cqw); aspect-ratio:1; border-radius:26%; background:#163f35; font-size:20px }
.allies :deep(.portrait) { max-width:12cqw }
.rewards { display:flex; align-items:center; white-space:nowrap; overflow-x:auto; gap:5px; padding:10px 1px 4px; font-size:13px }
.routes .gold { flex:none; margin-inline:auto; padding-inline:22px; min-height:42px }
.loot { display:flex; align-items:center; gap:12px; overflow-x:auto; padding:6px 0; white-space:nowrap }
.settlement>b { display:block; overflow-x:auto; white-space:nowrap; padding-block:4px }
.settlement button { margin-top:8px }
button:disabled { opacity:.55; cursor:default }
button { width:100%; padding:7px; font-size:14px }
p { font-size:14px; line-height:1.6; margin:7px 0 }
small { display:block; margin:6px 0; color:#744527 }
.settlement { background:#fff6dc; border:1px solid #c39357; border-radius:10px; margin:10px 0; padding:10px }
@media(max-height:740px) {
  .settlement { margin:4px 0; padding:4px; font-size:13px }
  .rewards { padding:2px 0 }
  p { margin:3px 0; font-size:13px }
}
</style>

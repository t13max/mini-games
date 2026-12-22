<script setup lang="ts">
import {RosterAction, InventoryAction} from '../../../core/defines/GameplayActions.ts'
import UnitPortrait from '../components/UnitPortrait.vue'
import {ItemUseType} from '../../../core/defines/GameplayEnums.ts'
import ShopPanel from './ShopPanel.vue'
import type {ShopOperation} from './ShopOperation.ts'
import type {RosterReq} from '../../../core/contracts/UnitContracts.ts'
import type {InventoryReq} from '../../../core/contracts/InventoryContracts.ts'
import TrainingButton from '../components/TrainingButton.vue'
import {computed, defineAsyncComponent, ref, watch} from 'vue'
import {vanillaTables} from '../../../core/template/GameTables.ts'
import {getLevelCosts} from '../../../core/gameplay/promotion/PromotionRules.ts'
import type {GameOverview} from '../../../core/GameSession.ts'
import {content} from '../../mod/ModStorage.ts'
import EquipmentPanel from './EquipmentPanel.vue'

const DungeonPanel = defineAsyncComponent(() => import('../dungeon/DungeonPanel.vue'))
const props = defineProps<{current: GameOverview; busy: boolean; notice: string}>()
const emit = defineEmits<{
    sync: [summary: typeof props.current]
    clear: []
    shop: [req: ShopOperation]
    roster: [req: RosterReq]
    inventory: [req: InventoryReq]
}>()
const tables = content.value?.tables ?? vanillaTables
const tab = ref('养成')
watch(tab, () => emit('clear'))
const selected = ref(props.current.units[0]?.id)
const unit = computed(() => props.current.units.find(row => row.id === selected.value) ?? props.current.units[0])
const targetLevel = ref(1)
const convertCount = ref(1)
watch(
    unit,
    row => {
        selected.value = row?.id
        targetLevel.value = row ? Math.min(row.level + 1, row.maxLevel) : 1
        convertCount.value = 1
    },
    {immediate: true}
)
const cost = computed(() =>
    unit.value &&
    Number.isInteger(targetLevel.value) &&
    targetLevel.value > unit.value.level &&
    targetLevel.value <= unit.value.maxLevel
        ? getLevelCosts(tables, unit.value.level, targetLevel.value)
        : undefined
)
const poolId = ref(props.current.poolId)
const pool = computed(() => tables.DrawPoolTemplate.find(row => row.Id === poolId.value)!)
const progress = computed(() => props.current.pools.find(row => row.id === poolId.value)!)
const special = ref(0)
const itemId = ref(10003)
const amount = ref(100)
const templateId = ref(1001)
const copies = ref(1)
const type = ref(tables.FormationTemplate[0]!.Type)
const teamIndex = ref(1)
const slots = computed(() => tables.FormationTemplate.find(row => row.Type === type.value)!.MaxUnits)
const positions = ref<number[]>([])
const team = computed(() => props.current.teams.find(row => row.type === type.value && row.index === teamIndex.value))
const saved = computed(
    () =>
        !!team.value &&
        positions.value.some(Boolean) &&
        positions.value.every((id, index) => id === (team.value?.positions[index] ?? 0))
)
watch(
    [team, type, teamIndex],
    () => {
        positions.value = Array.from({length: slots.value}, (_, index) => team.value?.positions[index] ?? 0)
    },
    {immediate: true}
)
function saveTeam() {
    const entries = positions.value.flatMap((id, slot) => (id ? [[slot, id]] : []))
    emit('roster', {
        action: RosterAction.Formation,
        type: type.value,
        teamIndex: teamIndex.value,
        positions: Object.fromEntries(entries)
    })
}
const recipeId = ref(tables.ComposeTemplate[0]?.Id)
const recipe = computed(() => tables.ComposeTemplate.find(row => row.Id === recipeId.value))
const materials = ref<number[]>([])
const confirmed = ref(false)
watch([recipe, () => props.current.units], () => {
    materials.value = []
    confirmed.value = false
})
const complete = computed(() => recipe.value?.CostUnitIds.every((_, i) => materials.value[i]))
const nameOf = (id: number) => tables.UnitTemplate.find(row => row.Id === id)!.Name
const countOf = (id: number) => props.current.items.find(row => row.id === id)?.count ?? 0
const itemName = (id: number) => tables.ItemTemplate.find(row => row.Id === id)?.Name
function summon(count: number) {
    const row = pool.value
    const alternative = !special.value && countOf(row.CostItemId) < count * row.CostCount
    if (alternative && (!row.AlternativeCostItemId || !row.AlternativeCostCount)) {
        emit('roster', {action: RosterAction.Draw, count, poolId: row.Id})
        return
    }
    if (
        alternative &&
        !window.confirm(
            '召唤券不足，是否消耗 ' +
                row.AlternativeCostCount * count +
                ' ' +
                itemName(row.AlternativeCostItemId) +
                ' 完成本次召唤？剩余召唤券将保留。'
        )
    )
        return
    emit('roster', {
        action: RosterAction.Draw,
        count,
        poolId: row.Id,
        ticketItemId: special.value,
        allowDiamond: alternative
    })
}
</script>

<template>
  <fieldset :disabled="busy">
    <div class="tabs">
      <button v-for="label in ['养成','装备','召唤','布阵','合成','商店','副本']" :key="label" :aria-pressed="tab === label" @click="tab = label">{{ label }}</button>
    </div>
    <p v-if="notice" role="status">{{ notice }}</p>
    <template v-if="tab === '养成' || tab === '装备'">
      <div v-if="unit" class="line">
      <UnitPortrait :id="unit.templateId"/>
      <select v-model="selected" aria-label="配装角色">
        <option v-for="hero in current.units" :key="hero.id" :value="hero.id">#{{ hero.id }} {{ hero.name }} · Lv.{{ hero.level }}</option>
      </select>
      </div>
      <p v-else>暂无角色，可以前往召唤。</p>
      <EquipmentPanel v-if="unit && tab === '装备'" :current="current" :unit-id="unit.id" :busy="busy" @change="emit('inventory', $event)" />
      <template v-else-if="unit">
        <div class="stats">
          <b>{{ unit.star }}★</b><b>{{ ['初始','进化','觉醒'][unit.stage] }}</b>
          <b>命座 {{ unit.constellation }}</b><b>重复 {{ unit.duplicates }}</b>
        </div>
        <div v-if="unit.level < unit.maxLevel" class="line">
          <label>升至 <input v-model.number="targetLevel" aria-label="目标等级" type="number" :min="unit.level + 1" :max="unit.maxLevel"> / {{ unit.maxLevel }}</label>
          <button :disabled="!cost" @click="emit('roster', { action: RosterAction.Level, unitId: unit.id, targetLevel })">升级</button>
          <small>{{ cost || '请选择有效等级' }}</small>
        </div>
        <p v-else>当前星级已满级</p>
        <div v-if="unit.stageCost" class="line">
          <small>{{ unit.stageCost }}</small>
          <button @click="emit('roster', { action: RosterAction.Stage, unitId: unit.id })">{{ unit.stage ? '觉醒' : '进化' }}</button>
        </div>
        <div v-if="unit.qualityCost" class="line">
          <small>{{ unit.qualityCost }}</small>
          <button @click="emit('roster', { action: RosterAction.Quality, unitId: unit.id })">升星</button>
        </div>
        <div class="line">
          <small>{{ unit.constellation >= 6 ? '命座已满' : '消耗 1 个重复角色' }}</small>
          <button :disabled="!unit.duplicates || unit.constellation >= 6" @click="emit('roster', { action: RosterAction.Constellation, unitId: unit.id })">提升命座</button>
        </div>
        <div v-if="unit.duplicates" class="line">
          <input v-model.number="convertCount" aria-label="转换数量" type="number" min="1" :max="unit.duplicates">
          <button :disabled="!Number.isInteger(convertCount) || convertCount < 1 || convertCount > unit.duplicates"
            @click="emit('roster', { action: RosterAction.Convert, unitId: unit.id, count: convertCount })">转为 {{ convertCount * unit.starshine }} 星辉</button>
        </div>
      </template>
    </template>
    <template v-else-if="tab === '召唤'">
      <select v-model="poolId" aria-label="召唤卡池" @change="special = 0">
        <option v-for="row in current.pools" :key="row.id" :value="row.id">{{ row.name }}</option>
      </select>
      <p>{{ pool.Desc }}</p>
      <div class="stats"><b>累计 {{ progress.total }}</b><b>四星 {{ progress.four }}/{{ pool.FourStarGuarantee }}</b><b>五星 {{ progress.five }}/{{ pool.FiveStarGuarantee }}</b></div>
      <select v-model="special" aria-label="召唤券类型">
        <option :value="0">{{ itemName(pool.CostItemId) }} × {{ countOf(pool.CostItemId) }}</option>
        <option v-for="ticket in tables.ItemTemplate.filter(item => item.UseType === ItemUseType.DrawTicket)" :key="ticket.Id" :value="ticket.Id">{{ ticket.Name }} × {{ countOf(ticket.Id) }}</option>
      </select>
      <div class="line"><button @click="summon(1)">单抽</button><button @click="summon(10)">十连召唤</button></div>
    </template>
    <template v-else-if="tab === '布阵'">
      <div class="line">
        <select v-model="type" aria-label="阵容类型"><option v-for="row in tables.FormationTemplate" :key="row.Id" :value="row.Type">玩法 {{ row.Type }}</option></select>
        <select v-model="teamIndex" aria-label="队伍"><option v-for="i in 3" :key="i" :value="i">第 {{ i }} 队</option></select>
      </div>
      <label v-for="(_, index) in positions" :key="index" class="line">
        <UnitPortrait :id="current.units.find(u=>u.id===positions[index])?.templateId" :size="34"/>
        位置 {{ index }}
        <select v-model="positions[index]" :aria-label="'位置 ' + index">
          <option :value="0">空位</option>
          <option v-for="hero in current.units" :key="hero.id" :value="hero.id">#{{ hero.id }} {{ hero.name }} · Lv.{{ hero.level }}</option>
        </select>
      </label>
      <p>同一玩法的不同队伍不能重复使用同一个角色实例。</p>
      <div class="line">
        <button @click="saveTeam">保存阵容</button>
        <TrainingButton :key="type + '-' + teamIndex" :name="current.name" :target="{ type, teamIndex }" :disabled="!saved || busy" />
      </div>
    </template>
    <DungeonPanel @sync="emit('sync', $event)" v-else-if="tab === '副本'" :current="current" />
    <ShopPanel @clear="emit('clear')" v-else-if="tab === '商店'" :current="current" @change="emit('shop', $event)" />
    <template v-else-if="recipe">
      <select v-model="recipeId" aria-label="合成目标">
        <option v-for="row in tables.ComposeTemplate" :key="row.Id" :value="row.Id">{{ nameOf(row.ResultUnitId) }}</option>
      </select>
      <p>每个材料角色至少 {{ recipe.RequiredQuality }}★，等级至少 {{ recipe.RequiredLevel }}。</p>
      <select v-for="(id, index) in recipe.CostUnitIds" :key="index" v-model="materials[index]" :aria-label="'材料 ' + (index + 1)" @change="confirmed = false">
        <option disabled :value="undefined">{{ nameOf(id) }}</option>
        <option v-for="hero in current.units.filter(row => row.templateId === id)" :key="hero.id" :value="hero.id">#{{ hero.id }} {{ hero.name }} {{ hero.star }}★ Lv.{{ hero.level }}</option>
      </select>
      <p><label><input v-model="confirmed" type="checkbox"> 确认消耗所选角色及其重复数量。装备和饰品保留，原阵位清空。</label></p>
      <button :disabled="!complete || !confirmed" @click="emit('roster', { action: RosterAction.Compose, composeTemplateId: recipe.Id, materialUnitIds: [...materials] })">确认合成</button>
    </template>
    <details v-if="tab === '养成'">
      <summary>GM 养成测试</summary>
      <p>以下操作直接修改当前存档。</p>
      <select v-model="templateId" aria-label="角色模板"><option v-for="row in tables.UnitTemplate.filter(row => row.Id !== 9001)" :key="row.Id" :value="row.Id">{{ row.Name }}</option></select>
      <button @click="emit('roster', { action: RosterAction.CreateUnit, templateId, count: 1 })">创建角色</button>
      <div v-if="unit" class="line">
        <input v-model.number="copies" type="number" aria-label="重复角色数量" min="0">
        <button @click="emit('roster', { action: RosterAction.Duplicate, unitId: unit.id, count: copies })">设置重复数量</button>
      </div>
      <select v-model="itemId" aria-label="道具模板"><option v-for="item in tables.ItemTemplate" :key="item.Id" :value="item.Id">{{ item.Name }}</option></select>
      <div class="line">
        <input v-model.number="amount" aria-label="发放数量" type="number" min="1">
        <button @click="emit('inventory', { action: InventoryAction.AddItem, id: itemId, count: amount })">发放道具</button>
      </div>
    </details>
  </fieldset>
</template>

<style scoped>
fieldset { padding:0; border:0; min-width:0; margin:0 }
.tabs,.stats,.line { display:flex; align-items:center; justify-content:space-between; gap:6px }
.tabs { margin-bottom:10px; display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:4px }
.tabs button { padding-inline:0 }
@media (max-width:374px) { .tabs { grid-template-columns:repeat(4,1fr) } }
button { padding:9px 5px; font-size:14px }
button:disabled { opacity:.55; cursor:default }
.line { padding:8px 0; border-bottom:1px solid #d5b17c; flex-wrap:wrap }
.line button { flex:none; padding:8px 12px }
.line select { flex:1; min-width:75px; margin:0 }
select,input[type=number] { padding:9px; color:inherit; background:#fff9e6; border:1px solid #bc8b52; border-radius:8px; font-size:14px }
select { width:100%; margin:4px 0 8px }
input[type=number] { width:76px }
.stats { border-radius:10px; background:#613821; color:#ffe1a1; font-size:13px; margin:8px 0; padding:11px }
small { max-width:68%; line-height:1.6 }
p { line-height:1.6; font-size:14px }
[role=status] { position:sticky; top:0; z-index:1; padding:9px; background:#f6eabc; border-radius:8px; color:#425423; overflow-wrap:anywhere }
summary { cursor:pointer; padding-top:16px; font-weight:bold }
</style>

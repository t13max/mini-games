<script setup lang="ts">
import {DrawManager} from '../../../core/gameplay/draw/DrawManager.ts'
import {computed, ref, watch} from 'vue'
import {ItemUseType, DrawType} from '../../../core/defines/GameplayEnums.ts'
import type {GameOverview} from '../../../core/gameplay/player/GameOverviewQuery.ts'
import type {DrawResp} from '../../../core/contracts/DrawContracts.ts'
import type {GameOperation} from '../../../core/contracts/SaveContracts.ts'
import {vanillaTables} from '../../../core/template/GameTables.ts'
import {content} from '../../mod/ModStorage.ts'
import ItemIcon from '../components/ItemIcon.vue'
import HeroCard from '../components/HeroCard.vue'

const props = defineProps<{current: GameOverview; draw?: DrawResp; busy: boolean}>()
const emit = defineEmits<{roster: [req: GameOperation]; dismiss: []}>()
const tables = content.value?.tables ?? vanillaTables
const poolId = ref(props.current.poolId)
const pool = computed(() => tables.DrawPoolTemplate.find(row => row.Id === poolId.value)!)
const progress = computed(() => props.current.pools.find(row => row.id === poolId.value)!)
const special = ref(0)
const tickets = tables.ItemTemplate.filter(item => item.UseType === ItemUseType.DrawTicket)
const countOf = (id: number) => props.current.items.find(item => item.id === id)?.count ?? 0
const nameOf = (id: number) => tables.ItemTemplate.find(item => item.Id === id)!.Name
const result = ref<HTMLDialogElement>()
const lastCount = ref(DrawType.One)
const cards = computed(() => {
    if (!props.draw) return []
    const rows = [
        ...props.draw.Reward.Units.map(unit => ({id: unit.TemplateId, duplicates: 0})),
        ...props.draw.Duplicates.map(unit => ({id: unit.TemplateId, duplicates: unit.DuplicateCount}))
    ]
    return rows.map(row => ({...row, unit: tables.UnitTemplate.find(unit => unit.Id === row.id)!}))
})
watch(
    () => props.draw,
    draw => {
        if (draw) result.value!.showModal()
    },
    {flush: 'post'}
)

function price(count: DrawType) {
    const row = pool.value
    const useAlternative =
        !special.value &&
        countOf(row.CostItemId) < count * row.CostCount &&
        row.AlternativeCostItemId > 0 &&
        row.AlternativeCostCount > 0
    const id = special.value || (useAlternative ? row.AlternativeCostItemId : row.CostItemId)
    const total = count * (special.value ? 1 : useAlternative ? row.AlternativeCostCount : row.CostCount)
    return {count, id, total, useAlternative, canBuy: countOf(id) >= total}
}
const offers = computed(() => [price(DrawType.One), price(DrawType.Ten)])
function summon(count: DrawType) {
    const offer = price(count)
    if (props.busy || !offer.canBuy) return
    if (
        offer.useAlternative &&
        !window.confirm(
            '召唤券不足, 是否消耗 ' + offer.total + ' ' + nameOf(offer.id) + ' 完成本次召唤? 剩余召唤券将保留.'
        )
    )
        return
    lastCount.value = count
    result.value?.close()
    emit('dismiss')
    const req = {count, poolId: poolId.value, ticketItemId: special.value, allowDiamond: offer.useAlternative}
    emit('roster', () => DrawManager.inst().draw(req))
}
</script>

<template>
  <select v-model="poolId" aria-label="召唤卡池" @change="special=0">
    <option v-for="row in current.pools" :key="row.id" :value="row.id">{{ row.name }}</option>
  </select>
  <div class="wallet">
    <b v-for="id in [special || pool.CostItemId,pool.AlternativeCostItemId].filter(Boolean)" :key="id">
      <ItemIcon :id="id" :size="30"/>{{ nameOf(id) }} × {{ countOf(id) }}
    </b>
  </div>
  <h2>累计 {{ progress.total }}</h2>
  <label>四星保底 <progress :value="progress.four" :max="pool.FourStarGuarantee"/> {{ progress.four }}/{{ pool.FourStarGuarantee }}</label>
  <label>五星保底 <progress :value="progress.five" :max="pool.FiveStarGuarantee"/> {{ progress.five }}/{{ pool.FiveStarGuarantee }}</label>
  <p>{{ pool.Desc }}</p>
  <select v-model="special" aria-label="召唤券类型">
    <option :value="0">{{ nameOf(pool.CostItemId) }} × {{ countOf(pool.CostItemId) }}</option>
    <option v-for="ticket in tickets" :key="ticket.Id" :value="ticket.Id">{{ ticket.Name }} × {{ countOf(ticket.Id) }}</option>
  </select>
  <div class="offers">
    <button v-for="offer in offers" :key="offer.count" :disabled="busy || !offer.canBuy" :aria-label="offer.count===1 ? '单抽' : '十连召唤'" @click="summon(offer.count)">
      {{ offer.count===1 ? '单抽' : '十连召唤' }}
      <small><ItemIcon :id="offer.id"/>{{ nameOf(offer.id) }} × {{ offer.total }}{{ offer.canBuy ? '' : ' (不足)' }}</small>
    </button>
  </div>
  <dialog ref="result" aria-label="召唤结果" @cancel="emit('dismiss')">
    <template v-if="draw">
      <h2>召唤结果</h2>
      <div class="results">
        <div v-for="(card,index) in cards" :key="index" class="hero-tile">
          <HeroCard :id="card.id" :name="card.unit.Name" :star="card.unit.Star">
            <strong v-if="!card.duplicates">NEW</strong>
            <span v-else>重复 +1 · 共 {{ card.duplicates }}</span>
          </HeroCard>
        </div>
      </div>
      <p><ItemIcon :id="draw.CostItemId"/>消耗 {{ nameOf(draw.CostItemId) }} × {{ draw.CostCount }} · 剩余 {{ countOf(draw.CostItemId) }}</p>
      <div class="offers">
        <button @click="result?.close();emit('dismiss')">收下</button>
        <button :disabled="busy || !price(lastCount).canBuy" @click="summon(lastCount)">再抽 {{ lastCount }} 次
          <small><ItemIcon :id="price(lastCount).id"/>{{ nameOf(price(lastCount).id) }} × {{ price(lastCount).total }}</small>
        </button>
      </div>
    </template>
  </dialog>
</template>

<style scoped>
select { width:100%; padding:10px; border:1px solid #bd8a49; border-radius:10px; background:#fff7df; font:inherit; color:inherit }
.wallet,.offers,label { display:flex; align-items:center; gap:8px; margin:12px 0; font-size:14px }
.wallet { flex-wrap:wrap; background:#57331e; color:#ffefbd; padding:12px; border-radius:12px; justify-content:space-around }
progress { min-width:0; flex:1; accent-color:#9651b5 }
label+label progress { accent-color:#e19518 }
small { display:block; margin-top:5px; font-size:13px }
dialog { background:radial-gradient(#fff6db,#f5d69b); color:#57341c; width:min(610px,94vw); border:5px solid #763a1e; border-radius:20px; text-align:center; padding:14px }
dialog::backdrop { background:#182424d9 }
.results { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:7px; max-height:52svh; overflow:auto; padding:4px }
.results>div:only-child { grid-column:1/-1; width:140px; justify-self:center }
strong { color:#a33814; letter-spacing:1px }
@media(max-width:520px){.results{grid-template-columns:repeat(3,minmax(0,1fr))}}
</style>

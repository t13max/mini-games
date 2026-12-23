<script setup lang="ts">
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import OptionPanel from '../components/OptionPanel.vue'
import {DrawManager} from '../../../gameplay/draw/DrawManager.ts'
import {computed, ref, watch} from 'vue'
import {ItemUseType, DrawType} from '../../../gameplay/defines/Enums.ts'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {DrawResp} from '../../../gameplay/contracts/DrawContracts.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'
import DetailIcon from '../components/DetailIcon.vue'
import HeroCard from '../components/HeroCard.vue'

const props = defineProps<{current: GameOverview; draw?: DrawResp; busy: boolean}>()
const emit = defineEmits<{roster: [req: GameOperation]; dismiss: []}>()
const tables = TemplateManager.inst().tables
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
  <OptionPanel v-model="poolId" title="召唤卡池" :options="current.pools" @update:model-value="special=0"/>
  <div class="wallet">
    <b v-for="id in [special || pool.CostItemId,pool.AlternativeCostItemId].filter(Boolean)" :key="id">
      <DetailIcon :id="id" :size="30" :count="countOf(id)"/>
    </b>
  </div>
  <h2>累计 {{ progress.total }}</h2>
  <label>四星保底 <progress :value="progress.four" :max="pool.FourStarGuarantee"/> {{ progress.four }}/{{ pool.FourStarGuarantee }}</label>
  <label>五星保底 <progress :value="progress.five" :max="pool.FiveStarGuarantee"/> {{ progress.five }}/{{ pool.FiveStarGuarantee }}</label>
  <p>{{ pool.Desc }}</p>
  <OptionPanel v-model="special" title="召唤券类型" :options="[0,...tickets.map(ticket=>ticket.Id)].map(id=>({id,name:nameOf(id||pool.CostItemId)+' × '+countOf(id||pool.CostItemId)}))"/>
  <div class="offers">
    <div v-for="offer in offers" :key="offer.count" class="offer">
      <DetailIcon :id="offer.id" :count="countOf(offer.id)" :required="offer.total"/>
      <button :disabled="busy || !offer.canBuy" :aria-label="offer.count===1 ? '单抽' : '十连召唤'" @click="summon(offer.count)">
        {{ offer.count===1 ? '单抽' : '十连召唤' }}
      </button>
    </div>
  </div>
  <dialog ref="result" aria-label="召唤结果" @cancel="emit('dismiss')">
    <template v-if="draw">
      <h2>召唤结果</h2>
      <div class="results">
        <div v-for="(card,index) in cards" :key="index" class="hero-tile">
          <DetailIcon :id="card.id" kind="units">
          <template #icon><HeroCard :id="card.id" :name="card.unit.Name" :star="card.unit.Star">
            <strong v-if="!card.duplicates">NEW</strong>
            <span v-else>重复 +1 · 共 {{ card.duplicates }}</span>
          </HeroCard></template>
          </DetailIcon>
        </div>
      </div>
      <p>消耗 <DetailIcon :id="draw.CostItemId"/> × {{ draw.CostCount }} · 剩余 {{ countOf(draw.CostItemId) }}</p>
      <div class="offers">
        <button @click="result?.close();emit('dismiss')">收下</button>
        <div class="offer">
          <DetailIcon :id="price(lastCount).id" :count="countOf(price(lastCount).id)" :required="price(lastCount).total"/>
          <button :disabled="busy || !price(lastCount).canBuy" @click="summon(lastCount)">再抽 {{ lastCount }} 次</button>
        </div>
      </div>
    </template>
  </dialog>
</template>

<style scoped>
.wallet,.offers,label { display:flex; align-items:center; gap:8px; margin:12px 0; font-size:14px }
.wallet { flex-wrap:wrap; background:#57331e; color:#ffefbd; padding:12px; border-radius:12px; justify-content:space-around }
progress { min-width:0; flex:1; accent-color:#9651b5 }
label+label progress { accent-color:#e19518 }
.offer { flex:1; display:grid; justify-items:center; gap:6px; font-size:13px }
.offer>button:last-child { width:100% }
.offers { align-items:end; flex-wrap:wrap }
.results :deep(.inspect) { white-space:normal; width:100%; padding:0 }
dialog { background:radial-gradient(#fff6db,#f5d69b); color:#57341c; width:min(610px,94vw); border:5px solid #763a1e; border-radius:20px; text-align:center; padding:14px }
dialog::backdrop { background:#182424d9 }
.results { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:7px; max-height:52svh; overflow:auto; padding:4px }
.results>div:only-child { grid-column:1/-1; width:140px; justify-self:center }
strong { color:#a33814; letter-spacing:1px }
@media(max-width:520px){.results{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-height:740px) {
  .wallet,.offers,label,h2,p { margin:5px 0 }
  .wallet { padding:5px }
  p { font-size:13px }
}
</style>

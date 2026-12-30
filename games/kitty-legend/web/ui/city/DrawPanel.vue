<script setup lang="ts">
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {parseTicketRule} from '../../../gameplay/template/TableValidator.ts'
import HelpButton from '../components/HelpButton.vue'
import ChoicePanel from '../components/ChoicePanel.vue'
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
const tickets = tables.ItemTemplate.filter(item => item.UseType === ItemUseType.DrawTicket).map(item => ({
    item,
    poolId: parseTicketRule(item).poolId
}))
const availableTickets = computed(() => tickets.filter(ticket => !ticket.poolId || ticket.poolId === poolId.value))
const countOf = (id: number) => props.current.items.find(item => item.id === id)?.count ?? 0
const nameOf = (id: number) => tables.ItemTemplate.find(item => item.Id === id)!.Name
const pending = ref<DrawType>()
const isPreviewOpen = ref(false)
const poolUnits = computed(() => {
    const ids = new Set(
        tables.DrawEntryTemplate.filter(row => row.PoolId === poolId.value && row.Weight > 0).map(row => row.UnitId)
    )
    return tables.UnitTemplate.filter(row => ids.has(row.Id)).sort((a, b) => b.Star - a.Star)
})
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
    if (offer.useAlternative && pending.value !== count) {
        pending.value = count
        return
    }
    pending.value = undefined
    lastCount.value = count
    result.value?.close()
    emit('dismiss')
    const req = {count, poolId: poolId.value, ticketItemId: special.value, allowDiamond: offer.useAlternative}
    emit('roster', () => DrawManager.inst().draw(req))
}
</script>

<template>
  <div class="pool-row">
  <OptionPanel v-model="poolId" title="召唤卡池" :options="current.pools" @update:model-value="special=0"/>
  <OptionPanel v-model="special" title="召唤券类型" :options="[0,...availableTickets.map(ticket=>ticket.item.Id)].map(id=>({id,name:nameOf(id||pool.CostItemId)+' × '+countOf(id||pool.CostItemId)}))"/>
  <HelpButton :text="pool.Desc+'\n本卡池累计召唤 '+progress.total+' 次'" title="召唤说明"/>
  </div>
  <template v-for="ticket in tickets" :key="ticket.item.Id">
    <small v-if="ticket.poolId && ticket.poolId!==poolId && countOf(ticket.item.Id)">
      {{ ticket.item.Name }}仅限{{ tables.DrawPoolTemplate.find(row=>row.Id===ticket.poolId)?.Name }}使用
    </small>
  </template>
  <button class="preview" aria-label="卡池预览" aria-haspopup="dialog" @click="isPreviewOpen=true">
    <span class="portraits">
      <HeroCard v-for="hero in poolUnits.slice(0,3)" :key="hero.Id" is-compact :id="hero.Id" :size="76" :name="hero.Name" :star="hero.Star"/>
    </span>
    <span>点击头像预览卡池 ›</span>
  </button>
  <ChoicePanel v-if="isPreviewOpen" class="pool-preview" :title="pool.Name" @close="isPreviewOpen=false">
    <div class="results">
      <DetailIcon v-for="hero in poolUnits" :key="hero.Id" kind="units" :id="hero.Id">
        <template #icon><HeroCard is-compact :id="hero.Id" :name="hero.Name" :star="hero.Star"/></template>
      </DetailIcon>
    </div>
  </ChoicePanel>
  <ChoicePanel v-if="pending" title="确认召唤" @close="pending=undefined">
    <p>召唤券不足, 消耗 {{ price(pending).total }} {{ nameOf(price(pending).id) }} 召唤 {{ pending }} 次? 剩余召唤券将保留.</p>
    <button class="gold" @click="summon(pending)">确认召唤</button>
  </ChoicePanel>
  <label>四星保底 <progress :value="progress.four" :max="pool.FourStarGuarantee"/> {{ progress.four }}/{{ pool.FourStarGuarantee }}</label>
  <label>五星保底 <progress :value="progress.five" :max="pool.FiveStarGuarantee"/> {{ progress.five }}/{{ pool.FiveStarGuarantee }}</label>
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
        <div v-for="(card,index) in cards" :key="index" class="result-card">
          <DetailIcon :id="card.id" kind="units">
          <template #icon><HeroCard is-compact :id="card.id" :name="card.unit.Name" :star="card.unit.Star"/>
            <span class="badge" :class="{fresh:!card.duplicates}">{{ card.duplicates?'重复':'新' }}</span>
          </template>
          </DetailIcon>
        </div>
      </div>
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
.offers,label { display:flex; align-items:center; gap:8px; margin:12px 0; font-size:14px }
progress { min-width:0; flex:1; accent-color:#9651b5 }
label+label progress { accent-color:#e19518 }
.offer { flex:1; display:grid; justify-items:center; gap:6px; font-size:13px }
.offer>button:last-child { width:100% }
.offers { align-items:end; flex-wrap:wrap }
.results :deep(.inspect) { padding:2px; width:100% }
dialog { color:#57341c; width:min(610px,94cqw); border:5px solid #763a1e; border-radius:20px; text-align:center; padding:14px }
dialog::backdrop { background:#182424d9 }
.results { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; max-height:52svh; overflow:auto; padding:4px }
.results>div:only-child { grid-column:1/-1; width:80px; justify-self:center }
.pool-row { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.35fr) auto; align-items:center; gap:5px }
.pool-row :deep(.trigger) { font-size:13px; padding:8px 2px }
.preview { display:grid; justify-items:center; gap:12px; width:100%; margin:clamp(6px,3vh,30px) 0; padding:16px 0 6px; background:radial-gradient(ellipse,#ffe898,transparent 70%); color:#81451e; border:none; box-shadow:none; text-shadow:none; font-size:13px }
.portraits { display:flex; gap:14px }
.portraits :deep(.portrait) { max-width:21cqw }
.portraits .hero:first-child { transform:rotate(-7deg) }
.portraits .hero:nth-child(2) { transform:translateY(-7px) scale(1.12) }
.portraits .hero:nth-child(3) { transform:rotate(7deg) }
.pool-preview :deep(.caption) { background:linear-gradient(#ffe7a7,#ffedc4); border:none; margin-inline:-12px; padding:12px; color:#85451c; font-size:18px }
.pool-preview :deep(.caption button) { border-radius:18px; padding:5px 14px }
.badge { position:absolute; bottom:3px; background:#553621; color:white; padding:1px 5px; border-radius:5px; font-size:12px }
.fresh { background:#b63218 }
@media(max-height:740px) {
  .offers,label,h2,p { margin:5px 0 }
  p { font-size:13px }
}
</style>

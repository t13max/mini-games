<script setup lang="ts">
import HelpButton from '../components/HelpButton.vue'
import PagedPanel from '../components/PagedPanel.vue'
import {RechargeManager} from '../../../gameplay/shop/RechargeManager.ts'
import {GiftPackManager} from '../../../gameplay/shop/GiftPackManager.ts'
import DetailIcon from '../components/DetailIcon.vue'
import {formatAmount} from '../components/formatAmount.ts'
import RewardLabel from '../components/RewardLabel.vue'
import {ref} from 'vue'
import {ShopManager} from '../../../gameplay/shop/ShopManager.ts'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import type {GameOverview} from '../../../gameplay/player/PlayerManager.ts'
import type {GameOperation} from '../../../gameplay/contracts/SaveContracts.ts'

defineProps<{current: GameOverview}>()
const emit = defineEmits<{clear: []; change: [req: GameOperation]}>()

const tab = ref('日常')
const catalog = ShopManager.inst().getPurchaseCatalog(TemplateManager.inst().tables)

function orderName(type: 'gift' | 'recharge', id: number) {
    const rows = type === 'gift' ? catalog.gifts : catalog.recharges
    return rows.find(row => row.id === id)?.name ?? '商品 #' + id
}

const orders = ref<HTMLDialogElement>()
</script>

<template>
  <div class="pages">
    <button v-for="label in ['日常', '礼包', '模拟充值']" :key="label" :aria-pressed="tab === label" @click="tab = label; emit('clear')">{{ label }}</button>
    <HelpButton title="商店说明" text="商品每天重置, 手动刷新会消耗对应货币."/>
  </div>
  <div v-if="tab === '日常'" role="region" aria-label="每日商店">
    <div class="balance">
      <b><DetailIcon :id="current.currencyId" :count="current.balance"/></b>
      <span>已刷新 {{ current.refreshCount }}/{{ current.refreshLimit }}</span>
      <DetailIcon v-if="current.refreshCost!==undefined" :id="current.currencyId"><template #label>{{ formatAmount(current.refreshCost) }}</template>刷新消耗 {{ current.refreshCost }}</DetailIcon>
      <button :aria-label="current.refreshCost===undefined ? '今日刷新已用完' : '刷新 · ' + current.refreshCost + ' ' + current.currency" :disabled="current.refreshCost === undefined" @click="emit('change', () => ShopManager.inst().refresh())">
        <template v-if="current.refreshCost===undefined">今日刷新已用完</template>
        <template v-else>刷新</template>
      </button>
    </div>
    <div class="goods">
      <div class="good" v-for="p in current.products" :key="p.slot">
        <RewardLabel :id="p.rewardId"/>
        <small>限购 {{ p.bought }}/{{ p.limit }}</small>
        <div class="cost">
          <em v-if="p.priceRate < 10000">{{ p.priceRate / 1000 }}折</em>
          <DetailIcon :id="p.currencyId" :size="18"><template #label>{{ formatAmount(p.cost) }}</template>价格 {{ p.cost }}</DetailIcon>
        </div>
        <button :aria-label="'购买槽位 ' + p.slot + ' ' + p.name" :disabled="p.locked || !p.count || p.bought >= p.limit"
          @click="emit('change', () => ShopManager.inst().buy({index:p.slot}))">
          {{ p.locked ? '未解锁' : !p.count ? '已售罄' : p.bought >= p.limit ? '已达限购' : '购买' }}
        </button>
      </div>
    </div>
  </div>
  <div v-else-if="tab === '礼包'" role="region" aria-label="钻石礼包">
    <PagedPanel :items="catalog.gifts" :size="4" v-slot="{rows}">
    <div class="product" v-for="row in rows" :key="row.id">
      <div>
        <b>{{ row.name }}</b>
        <small><RewardLabel :id="row.rewardId"/></small>
      </div>
      <div class="price">
        <DetailIcon :id="row.itemId"><template #label>{{ formatAmount(row.cost) }}</template>价格 {{ row.cost }}</DetailIcon>
        <button :aria-label="'购买' + row.name" @click="emit('change', now => GiftPackManager.inst().purchase({giftPackId:row.id}, now))">
          购买
        </button>
      </div>
    </div>
    </PagedPanel>
  </div>
  <div v-else-if="tab === '模拟充值'" role="region" aria-label="本地模拟充值">
    <div class="balance">只发放游戏道具, 不会真实扣款.<button @click="orders?.showModal()">购买记录</button></div>
    <PagedPanel :items="catalog.recharges" :size="5" v-slot="{rows}">
    <div class="product" v-for="row in rows" :key="row.id">
      <b><RewardLabel :id="row.rewardId"/></b>
      <button @click="emit('change', now => RechargeManager.inst().purchase({rechargeId:row.id}, now))">模拟 {{ row.price }} 元</button>
    </div>
    </PagedPanel>
  </div>
  <dialog ref="orders" aria-label="购买记录">
    <div class="history"><button @click="orders?.close()">关闭记录</button></div>
    <h2>礼包与模拟充值记录</h2>
    <p v-if="!current.orders.length">暂无订单</p>
    <div class="product" v-for="order in current.orders" :key="order.orderId">
      <div>
        <b>#{{ order.orderId }} · {{ order.type === 'gift' ? '礼包' : '模拟充值' }}</b>
        <small>{{ new Date(order.createAt * 1000).toLocaleString('zh-CN') }}</small>
      </div>
      <span>{{ orderName(order.type, order.id) }}</span>
    </div>
  </dialog>
</template>

<style scoped>
.pages { display:flex; gap:5px; margin:4px 0 }
.pages button:not(.help) { flex:auto; padding:7px 2px; font-size:13px }
.goods { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:5px; margin-top:6px }
.good { display:grid; justify-items:center; align-content:center; background:#fff6df; border:1px solid #ce9d61; border-radius:11px; padding:4px; font-size:12px }
.good button { width:100%; padding:5px 0 }
.good small { font-size:12px }
.cost { display:flex; align-items:center; font-size:12px }
.cost em { margin:0; padding:1px; font-size:10px }
.product { overflow-wrap:anywhere }
.price { display:grid; flex:none; gap:3px; font-size:13px }
.product,.balance { display:flex; justify-content:space-between; align-items:center; gap:6px }
dialog { background:#fff0c9; color:#502b19; border:4px solid #713f24; border-radius:18px; width:min(450px,94vw) }
dialog::backdrop { background:#27160ccc }
.history { text-align:right }
.history button { font-size:12px; padding:6px 10px }
.balance { margin-top:5px; padding:10px; background:#613821; color:#ffe1a1; border-radius:9px; font-size:14px }
.product { padding:5px 2px; border-bottom:1px solid #c99f69; font-size:15px }
small { display:block; line-height:1.6; color:#744527; overflow-wrap:anywhere }
em { margin-left:6px; padding:2px 5px; font: bold 12px sans-serif; color:#fff7da; background:#a33f22; border-radius:5px }
button { flex:none; padding:9px; font-size:13px }
button:disabled { opacity:.55; cursor:default }
.balance { flex-wrap:wrap }
@media(max-height:740px) {
  .balance,.product { padding:3px }
  .product small { line-height:1.2 }
  .price button,.balance button { padding:6px 8px }
  .price { gap:0 }
}
</style>

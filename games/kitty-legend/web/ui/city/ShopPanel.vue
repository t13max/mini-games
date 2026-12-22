<script setup lang="ts">
import {ShopManager} from '../../../core/gameplay/shop/ShopManager.ts'
import {RechargeManager} from '../../../core/gameplay/shop/RechargeManager.ts'
import {GiftPackManager} from '../../../core/gameplay/shop/GiftPackManager.ts'
import ItemIcon from '../components/ItemIcon.vue'
import RewardLabel from '../components/RewardLabel.vue'
import {ref} from 'vue'
import {getPurchaseCatalog} from '../../../core/gameplay/shop/PurchaseQuery.ts'
import {content} from '../../mod/ModStorage.ts'
import type {GameOverview} from '../../../core/gameplay/player/GameOverviewQuery.ts'
import type {GameOperation} from '../../../core/contracts/SaveContracts.ts'

const props = defineProps<{current: GameOverview}>()
const emit = defineEmits<{clear: []; change: [req: GameOperation]}>()

const tab = ref('日常')
const catalog = getPurchaseCatalog(content.value?.tables)
const balance = (itemId: number) => props.current.items.find(item => item.id === itemId)?.count ?? 0

function orderName(type: 'gift' | 'recharge', id: number) {
    const rows = type === 'gift' ? catalog.gifts : catalog.recharges
    return rows.find(row => row.id === id)?.name ?? '商品 #' + id
}

const orders = ref<HTMLDialogElement>()
</script>

<template>
  <div class="history"><button @click="orders?.showModal()">购买记录</button></div>
  <div class="pages">
    <button v-for="label in ['日常', '礼包', '模拟充值']" :key="label" :aria-pressed="tab === label" @click="tab = label; emit('clear')">{{ label }}</button>
  </div>
  <div v-if="tab === '日常'" role="region" aria-label="每日商店">
    <div class="balance">
      <b><ItemIcon :id="current.currencyId"/>{{ current.currency }} {{ current.balance }}</b>
      <span>已刷新 {{ current.refreshCount }}/{{ current.refreshLimit }}</span>
    </div>
    <div class="product" v-for="p in current.products" :key="p.slot">
      <div>
        <b>{{ p.name }}</b>
        <em v-if="p.priceRate < 10000">{{ p.priceRate / 1000 }} 折</em>
        <small><RewardLabel :id="p.rewardId"/></small>
        <small>库存 {{ p.count }} · 今日已购 {{ p.bought }}/{{ p.limit }}</small>
      </div>
      <button :aria-label="'购买槽位 ' + p.slot + ' ' + p.name" :disabled="p.locked || !p.count || p.bought >= p.limit"
        @click="emit('change', () => ShopManager.inst().buy({index:p.slot}))">
        <ItemIcon v-if="!p.locked && p.count && p.bought < p.limit" :id="p.currencyId"/>
        {{ p.locked ? '未解锁' : !p.count ? '已售罄' : p.bought >= p.limit ? '已达限购' : p.cost + ' ' + p.currency }}
      </button>
    </div>
    <footer>
      <button :disabled="current.refreshCost === undefined" @click="emit('change', () => ShopManager.inst().refresh())">
        {{ current.refreshCost === undefined ? '今日刷新已用完' : '刷新 · ' + current.refreshCost + ' ' + current.currency }}
      </button>
    </footer>
  </div>
  <div v-else-if="tab === '礼包'" role="region" aria-label="钻石礼包">
    <div class="product" v-for="row in catalog.gifts" :key="row.id">
      <div>
        <b>{{ row.name }}</b>
        <small><RewardLabel :id="row.rewardId"/></small>
        <small>持有 {{ balance(row.itemId) }} {{ row.currency }}</small>
      </div>
      <button :aria-label="'购买' + row.name" @click="emit('change', now => GiftPackManager.inst().purchase({giftPackId:row.id}, now))">
        <ItemIcon :id="row.itemId"/>{{ row.cost }} {{ row.currency }}
      </button>
    </div>
  </div>
  <div v-else-if="tab === '模拟充值'" role="region" aria-label="本地模拟充值">
    <div class="balance">只发放游戏道具，不会真实扣款。</div>
    <div class="product" v-for="row in catalog.recharges" :key="row.id">
      <b><RewardLabel :id="row.rewardId"/></b>
      <button @click="emit('change', now => RechargeManager.inst().purchase({rechargeId:row.id}, now))">模拟 {{ row.price }} 元</button>
    </div>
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
.pages { display:flex; gap:5px; margin:12px 0 }
.pages button { flex:auto; padding:7px 2px; font-size:13px }
.product { overflow-wrap:anywhere }
.product,.balance,footer { display:flex; justify-content:space-between; align-items:center; gap:6px }
dialog { background:#fff0c9; color:#502b19; border:4px solid #713f24; border-radius:18px; width:min(450px,94vw) }
dialog::backdrop { background:#27160ccc }
.history { text-align:right }
.history button { font-size:12px; padding:6px 10px }
.balance { margin-top:12px; padding:10px; background:#613821; color:#ffe1a1; border-radius:9px; font-size:14px }
.product { padding:10px 2px; border-bottom:1px solid #c99f69; font-size:15px }
small { display:block; line-height:1.6; color:#744527; overflow-wrap:anywhere }
em { margin-left:6px; padding:2px 5px; font: bold 12px sans-serif; color:#fff7da; background:#a33f22; border-radius:5px }
button { flex:none; padding:9px; font-size:13px }
button:disabled { opacity:.55; cursor:default }
footer { margin-top:12px; flex-wrap:wrap }
</style>

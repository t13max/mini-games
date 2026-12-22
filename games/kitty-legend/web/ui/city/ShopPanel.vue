<script setup lang="ts">
import {ref} from 'vue'
import {getPurchaseCatalog} from '../../../core/gameplay/shop/PurchaseQuery.ts'
import {content} from '../../mod/ModStorage.ts'
import type {GameOverview} from '../../../core/GameSession.ts'
import type {ShopOperation} from './ShopOperation.ts'

const props = defineProps<{current: GameOverview}>()
const emit = defineEmits<{clear: []; change: [req: ShopOperation]}>()

const tab = ref('日常')
const catalog = getPurchaseCatalog(content.value?.tables)
const balance = (itemId: number) => props.current.items.find(item => item.id === itemId)?.count ?? 0

function orderName(type: 'gift' | 'recharge', id: number) {
    const rows = type === 'gift' ? catalog.gifts : catalog.recharges
    return rows.find(row => row.id === id)?.name ?? '商品 #' + id
}

function advanceDay() {
    const {signed, signReward, day} = props.current
    const warning = !signed && signReward !== undefined ? '今天还没签到，换日后将错过奖励。' : ''
    if (window.confirm(warning + '进入第 ' + (day + 1) + ' 天后，体力将重置为 120，商店会刷新。确定继续吗？')) {
        emit('change', session => session.shop.advanceDay())
    }
}
</script>

<template>
  <div class="pages">
    <button v-for="label in ['日常', '礼包', '模拟充值', '订单']" :key="label" :aria-pressed="tab === label" @click="tab = label; emit('clear')">{{ label }}</button>
  </div>
  <div v-if="tab === '日常'" role="region" aria-label="每日商店">
    <div class="sign">
      <b>第 {{ current.day }} 天 · 签到</b>
      <button :disabled="current.signed || current.signReward === undefined" @click="emit('change', session => session.shop.signIn())">
        {{ current.signed ? '已签到' : '领取签到' }}
      </button>
      <small>{{ current.signReward ?? '今日无签到奖励' }}</small>
    </div>
    <div class="balance">
      <b>{{ current.currency }} {{ current.balance }}</b>
      <span>已刷新 {{ current.refreshCount }}/{{ current.refreshLimit }}</span>
    </div>
    <div class="product" v-for="p in current.products" :key="p.slot">
      <div>
        <b>{{ p.name }}</b>
        <em v-if="p.priceRate < 10000">{{ p.priceRate / 1000 }} 折</em>
        <small>{{ p.desc }}</small>
        <small>库存 {{ p.count }} · 今日已购 {{ p.bought }}/{{ p.limit }}</small>
      </div>
      <button :aria-label="'购买槽位 ' + p.slot + ' ' + p.name" :disabled="p.locked || !p.count || p.bought >= p.limit"
        @click="emit('change', session => session.shop.buyProduct({index:p.slot}))">
        {{ p.locked ? '未解锁' : !p.count ? '已售罄' : p.bought >= p.limit ? '已达限购' : p.cost + ' ' + p.currency }}
      </button>
    </div>
    <footer>
      <button :disabled="current.refreshCost === undefined" @click="emit('change', session => session.shop.refreshShop())">
        {{ current.refreshCost === undefined ? '今日刷新已用完' : '刷新 · ' + current.refreshCost + ' ' + current.currency }}
      </button>
      <button @click="advanceDay">下一天</button>
    </footer>
  </div>
  <div v-else-if="tab === '礼包'" role="region" aria-label="钻石礼包">
    <div class="product" v-for="row in catalog.gifts" :key="row.id">
      <div>
        <b>{{ row.name }}</b>
        <small>{{ row.reward }}</small>
        <small>持有 {{ balance(row.itemId) }} {{ row.currency }}</small>
      </div>
      <button :aria-label="'购买' + row.name" @click="emit('change', session => session.shop.purchaseGiftPack({giftPackId:row.id}))">
        {{ row.cost }} {{ row.currency }}
      </button>
    </div>
  </div>
  <div v-else-if="tab === '模拟充值'" role="region" aria-label="本地模拟充值">
    <div class="balance">只发放游戏道具，不会真实扣款。</div>
    <div class="product" v-for="row in catalog.recharges" :key="row.id">
      <b>{{ row.reward }}</b>
      <button @click="emit('change', session => session.shop.recharge({rechargeId:row.id}))">模拟 {{ row.price }} 元</button>
    </div>
  </div>
  <div v-else role="region" aria-label="购买记录">
    <p v-if="!current.orders.length">暂无订单</p>
    <div class="product" v-for="order in current.orders" :key="order.orderId">
      <div>
        <b>#{{ order.orderId }} · {{ order.type === 'gift' ? '礼包' : '模拟充值' }}</b>
        <small>{{ new Date(order.createAt * 1000).toLocaleString('zh-CN') }}</small>
      </div>
      <span>{{ orderName(order.type, order.id) }}</span>
    </div>
  </div>
</template>

<style scoped>
.pages { display:flex; gap:5px; margin:12px 0 }
.pages button { flex:auto; padding:7px 2px; font-size:13px }
.product { overflow-wrap:anywhere }
.sign,.product,.balance,footer { display:flex; justify-content:space-between; align-items:center; gap:6px }
.sign { flex-wrap:wrap; padding:10px; background:#fff6dc; border:1px solid #c39357; border-radius:10px }
.sign small { width:100% }
.balance { margin-top:12px; padding:10px; background:#613821; color:#ffe1a1; border-radius:9px; font-size:14px }
.product { padding:10px 2px; border-bottom:1px solid #c99f69; font-size:15px }
small { display:block; line-height:1.6; color:#744527; overflow-wrap:anywhere }
em { margin-left:6px; padding:2px 5px; font: bold 12px sans-serif; color:#fff7da; background:#a33f22; border-radius:5px }
button { flex:none; padding:9px; font-size:13px }
button:disabled { opacity:.55; cursor:default }
footer { margin-top:12px; flex-wrap:wrap }
</style>

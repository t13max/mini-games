<script setup lang="ts">
import {computed, ref} from 'vue'
import {TemplateManager} from '../../../gameplay/template/TemplateManager.ts'
import {formatAmount} from './formatAmount.ts'
import ChoicePanel from './ChoicePanel.vue'
import ItemIcon from './ItemIcon.vue'
import UnitPortrait from './UnitPortrait.vue'

const props = withDefaults(
    defineProps<{
        id: number
        kind?: 'items' | 'equipment' | 'accessories' | 'units'
        size?: number
        count?: number
        required?: number
        isTile?: boolean
        isWorn?: boolean
        canUse?: boolean
        busy?: boolean
    }>(),
    {kind: 'items', size: 26}
)
const emit = defineEmits<{use: []}>()
const isOpen = ref(false)
const tables = TemplateManager.inst().tables
const entry = computed(() => {
    switch (props.kind) {
        case 'units':
            return tables.UnitTemplate.find(row => row.Id === props.id)!
        case 'equipment':
            return tables.EquipTemplate.find(row => row.Id === props.id)!
        case 'accessories':
            return tables.AccessoryTemplate.find(row => row.Id === props.id)!
        case 'items':
            return tables.ItemTemplate.find(row => row.Id === props.id)!
    }
})
function useItem() {
    isOpen.value = false
    emit('use')
}
</script>

<template>
  <button type="button" class="inspect" :class="{tile:isTile,worn:isWorn,short:required!==undefined && (count ?? 0)<required}"
    :aria-label="entry.Name" aria-haspopup="dialog" @click="isOpen=true">
    <slot name="icon">
      <UnitPortrait v-if="kind==='units'" :id="id" :size="size"/>
      <ItemIcon v-else :kind="kind" :id="id" :size="size"/>
    </slot>
    <span v-if="isWorn" class="badge">已佩戴</span>
    <span v-if="count!==undefined" class="amount">{{ required===undefined ? formatAmount(count) : count }}<template v-if="required!==undefined">/{{ required }}</template></span>
    <slot name="label"/>
  </button>
  <Teleport to="body">
    <ChoicePanel v-if="isOpen" :title="entry.Name" @close="isOpen=false">
      <div class="detail">
        <UnitPortrait v-if="kind==='units'" :id="id" :size="64"/>
        <ItemIcon v-else :kind="kind" :id="id" :size="64"/>
        <div>
          <div v-if="'Role' in entry">{{ entry.Role }} · 初始 {{ entry.Star }}★</div>
          <div v-else>{{ entry.Desc }}</div>
          <div v-if="count!==undefined">拥有 {{ count }}<template v-if="required!==undefined"> / 需要 {{ required }}</template></div>
          <slot/>
        </div>
      </div>
      <button v-if="canUse" class="use" :disabled="busy" @click="useItem">使用</button>
    </ChoicePanel>
  </Teleport>
</template>

<style scoped>
button.inspect { display:inline-flex; align-items:center; justify-content:center; position:relative; flex:none; vertical-align:middle; border:0; padding:2px; background:none; box-shadow:none; font:inherit; color:inherit; text-shadow:none; white-space:nowrap; touch-action:manipulation }
.inspect:hover { background:#d6993630 }
.inspect.short { color:#aa271d; font-weight:bold }
.inspect.tile { width:72px; height:72px; border:2px solid #b38449; border-radius:13px; background:linear-gradient(#fff6d7,#eac584) }
.tile :deep(img) { margin:0 }
.tile .amount,.badge { position:absolute; bottom:2px; right:3px; padding:1px 4px; background:#402715; color:#fff6ce; border-radius:5px; font:bold 12px/16px Arial,sans-serif }
.worn { filter:grayscale(1); opacity:.72 }
.badge { left:3px; top:2px; bottom:auto; text-align:center }
.detail { display:flex; align-items:center; gap:14px; padding:10px 4px; line-height:1.7; overflow-wrap:anywhere; font-size:14px }
.use { display:block; margin:10px auto 0; padding:8px 36px }
</style>

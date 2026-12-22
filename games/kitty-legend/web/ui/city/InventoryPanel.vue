<script setup lang="ts">
import {itemImage} from '../../texture/TextureStorage.ts'
import type {GameOverview} from '../../../core/GameSession.ts'
import {InventoryAction} from '../../../core/defines/GameplayActions.ts'
import type {InventoryReq} from '../../../core/contracts/InventoryContracts.ts'
defineProps<{current: GameOverview; busy: boolean}>()
const emit = defineEmits<{change: [req: InventoryReq]}>()
</script>
<template>
        <h3>背包</h3>
        <p v-for="item in current.items" :key="item.id">
          <img v-if="itemImage(item.id)" :src="itemImage(item.id)" alt="" width="28" height="28">
          {{ item.name }} × {{ item.count }}
          <button v-if="item.usable" :disabled="busy" @click="emit('change', { action: InventoryAction.UseItem, id: item.id, count: 1 })">使用</button>
        </p>
</template>
<style scoped>
button { flex:none; padding:9px 14px }
button:disabled { opacity:.5; cursor:default }
h3 { border-bottom:1px solid #bc8b52; padding-bottom:6px }
p { font-size:15px }
</style>

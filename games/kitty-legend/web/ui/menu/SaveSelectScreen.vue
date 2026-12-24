<script setup lang="ts">
import {defineAsyncComponent, onMounted, ref} from 'vue'
import ChoicePanel from '../components/ChoicePanel.vue'
import type {useSaveSelection} from './useSaveSelection.ts'
import {content} from '../../mod/ModStorage.ts'
const isDeleting = ref(false)
const DebugPanel = defineAsyncComponent(() => import('../debug/DebugPanel.vue'))
const props = defineProps<{game: ReturnType<typeof useSaveSelection>; isDebug: boolean}>()
defineEmits<{enter: []}>()
const {slots, name, recent, current, busy, importInput, transferAsync, loadAsync} = props.game
onMounted(async () => {
    if (recent.value) await loadAsync(recent.value)
})
</script>

<template>
  <div class="centered">
    <article class="book">
      <h1>{{ isDebug ? 'GM 工具' : '冒险存档' }}</h1>
      <p>{{ content ? '当前 Mod 组合使用独立存档.' : '进度保存在当前浏览器.' }}</p>
      <select v-if="slots.length" aria-label="选择存档" :value="name" :disabled="busy" @change="loadAsync(($event.target as HTMLSelectElement).value)">
        <option v-for="slot in slots" :key="slot" :value="slot">{{ slot }}</option>
      </select>
      <p v-else>暂无存档, 可从主菜单开始新的冒险.</p>
      <template v-if="current">
        <p>第 {{ current.day }} 天 · 体力 {{ current.stamina }} · 战力 {{ current.power }}</p>
        <p v-if="!current.selected">尚未选择初始角色</p>
        <button v-if="!isDebug" class="gold" :disabled="busy" @click="$emit('enter')">进入游戏</button>
        <DebugPanel v-else-if="current.selected" :key="current.name" :current="current" :game="game"/>
      </template>
      <div v-if="!isDebug" class="save-actions">
        <input hidden ref="importInput" :disabled="busy" type="file" accept="application/json,.json" @change="transferAsync('import')">
        <button :disabled="busy" @click="importInput?.click()">导入存档</button>
        <button v-if="current" :disabled="busy" @click="transferAsync('export')">导出存档</button>
        <button v-if="current" :disabled="busy" @click="isDeleting=true">删除存档</button>
        <ChoicePanel v-if="isDeleting" title="删除存档" @close="isDeleting=false">
          <p class="warning">永久删除存档 <strong>{{ name }}</strong>? 删除后无法恢复.</p>
          <div class="save-actions">
            <button autofocus @click="isDeleting=false">取消</button>
            <button :disabled="busy" @click="isDeleting=false; transferAsync('delete')">确认删除</button>
          </div>
        </ChoicePanel>
      </div>
    </article>
  </div>
</template>

<style scoped>
.warning { background:#ffe1b8; color:#782911; padding:12px; border-left:4px solid #ac4120; border-radius:6px; overflow-wrap:anywhere }
.save-actions { display:flex; gap:6px; margin-top:18px; flex-wrap:wrap }
.save-actions button { font-size:14px; min-width:74px }
</style>

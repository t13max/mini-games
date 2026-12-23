<script setup lang="ts">
import {provideIcons} from './ui/components/useIcon.ts'
import {useMusic} from './render/Music.ts'
import {GameBootstrap} from '../gameplay/GameBootstrap.ts'
import {computed, defineAsyncComponent, onMounted, onUnmounted, ref} from 'vue'
import {framesPerSecond, preferences} from './settings/SettingsState.ts'
import {content, restoreModsAsync} from './mod/ModStorage.ts'
import {useSaveSelection} from './ui/menu/useSaveSelection.ts'
import TipsPanel from './ui/components/TipsPanel.vue'
import MainMenuScreen from './ui/menu/MainMenuScreen.vue'

useMusic()

const CharacterScreen = defineAsyncComponent(() => import('./ui/components/CharacterScreen.vue'))
const CityScreen = defineAsyncComponent(() => import('./ui/city/CityScreen.vue'))
const SaveSelectScreen = defineAsyncComponent(() => import('./ui/menu/SaveSelectScreen.vue'))
const SettingsScreen = defineAsyncComponent(() => import('./ui/settings/SettingsScreen.vue'))
const ModScreen = defineAsyncComponent(() => import('./ui/menu/ModScreen.vue'))
const standalone = Boolean(import.meta.env.KITTY_STANDALONE)
const titles = {
    menu: '小猫猫传奇',
    create: '新的冒险',
    saves: '读取存档',
    starter: '选择初始角色',
    city: '主城',
    preview: '开发工具',
    debug: 'GM 工具'
}
const page = ref<keyof typeof titles>('menu')
const showSettings = ref(false)
const showMods = ref(false)
const restoring = ref(true)
const restoreError = ref('')
const game = useSaveSelection()
provideIcons()
const {current, busy, message, notice, recent, newName} = game
const isLocked = computed(() => busy.value || restoring.value)

function navigate(target: keyof typeof titles) {
    message.value = notice.value = newName.value = ''
    game.draw.value = undefined
    page.value = target
    window.scrollTo(0, 0)
}

async function enterAsync() {
    if (await game.rememberAsync()) navigate(current.value!.selected ? 'city' : 'starter')
}

async function continueAsync() {
    await game.loadAsync(recent.value)
    if (!message.value) await enterAsync()
}

async function createAsync() {
    await game.createAsync()
    if (!message.value) await enterAsync()
}

async function selectAsync(id: number) {
    await game.selectAsync(id)
    if (current.value?.selected) navigate('city')
}

async function refreshAsync() {
    restoreError.value = ''
    try {
        GameBootstrap.inst().start(content.value)
        await game.refreshAsync()
    } catch (cause) {
        restoreError.value = cause instanceof Error ? cause.message : '启动游戏失败'
    }
}

onUnmounted(() => GameBootstrap.inst().shutdown())

onMounted(async () => {
    try {
        await restoreModsAsync()
        await refreshAsync()
        if (new URLSearchParams(location.search).get('preview') === 'effects') navigate('preview')
    } catch (cause) {
        restoreError.value = cause instanceof Error ? cause.message : '读取扩展失败'
    } finally {
        restoring.value = false
    }
})
</script>

<template>
  <header v-if="page !== 'city'">
    <template v-if="page === 'menu'">
      <a v-if="!standalone" href="../" aria-label="返回游戏大厅">❮ 大厅</a>
      <strong v-else>{{ titles.menu }}</strong>
    </template>
    <button v-else class="back" :disabled="isLocked" @click="navigate(page === 'debug' ? 'preview' : 'menu')">{{ page === 'debug' ? '返回预览' : '主菜单' }}</button>
    <strong v-if="page !== 'menu'">{{ titles[page] }}</strong>
    <div class="tools">
      <button v-if="page === 'preview'" :disabled="isLocked" @click="navigate('debug')">GM 工具</button>
      <button v-if="page === 'menu'" :disabled="isLocked" @click="showMods = true" :class="{ enabled: content }">Mod</button>
      <button :disabled="isLocked" @click="showSettings = true">设置</button>
    </div>
  </header>
  <SettingsScreen v-if="showSettings" @close="showSettings=false"/>
  <ModScreen v-if="showMods" @close="showMods=false" @applied="refreshAsync" />
  <output class="fps" v-if="preferences.showFps">{{ framesPerSecond }} FPS</output>
  <TipsPanel :message="message" :notice="notice"/>
  <p v-if="restoreError" class="failure" role="alert">{{ restoreError }}</p>
  <MainMenuScreen v-if="page === 'menu'" :recent="recent" :busy="isLocked || !!restoreError"
    @resume="continueAsync" @create="navigate('create')" @load="navigate('saves')" @preview="navigate('preview')" />
  <div v-else-if="page === 'create'" class="centered">
    <article class="book">
      <h1>新的冒险</h1>
      <form @submit.prevent="createAsync">
        <label for="save-name">新存档名</label>
        <input id="save-name" v-model="newName" maxlength="32" required :disabled="busy" placeholder="输入冒险队的名字">
        <p>建档后选择初始角色. 进度自动保存在当前浏览器.</p>
        <button class="gold" :disabled="busy || !newName.trim()">新建存档</button>
      </form>
    </article>
  </div>
  <SaveSelectScreen v-else-if="page === 'saves' || page === 'debug'" :game="game" :is-debug="page === 'debug'" @enter="enterAsync" />
  <CharacterScreen v-else-if="page === 'preview' || page === 'starter'" :is-starter="page === 'starter'" :busy="busy" :is-paused="showSettings" @choose="selectAsync"/>
  <CityScreen @menu="navigate('menu')" @settings="showSettings=true" v-else-if="page === 'city' && current" :game="game" :current="current" />
</template>

<script setup lang="ts">
import {version} from '../../../package.json'
import UnitPortrait from '../components/UnitPortrait.vue'
defineProps<{recent: string; busy: boolean}>()
defineEmits<{resume: []; create: []; load: []; preview: []}>()
</script>

<template>
  <div class="centered">
    <small class="version">v{{ version }}</small>
    <div class="landing">
      <div class="heroes">
        <UnitPortrait v-for="id in [1002,1001,1009]" :key="id" :id="id" :size="76"/>
      </div>
      <h1>小猫猫传奇</h1>
      <div class="menu">
        <button v-if="recent" aria-label="继续游戏" class="gold" :disabled="busy" @click="$emit('resume')">继续游戏 <small>{{ recent }}</small></button>
        <button :class="{gold: !recent}" :disabled="busy" @click="$emit('create')">新的冒险</button>
        <button :disabled="busy" @click="$emit('load')">读取存档</button>
      </div>
      <button class="developer" :disabled="busy" @click="$emit('preview')">开发工具</button>
    </div>
  </div>
</template>

<style scoped>
.version { position:fixed; right:calc(50vw - 50cqw + max(14px,env(safe-area-inset-right))); bottom:max(10px,env(safe-area-inset-bottom)); color:#fff2bd; text-shadow:0 1px 3px #371c12; pointer-events:none }
.landing { text-align:center; width:min(420px,100%) }
.heroes { display:flex; align-items:center; justify-content:center; margin-bottom:20px }
.heroes span { transform:rotate(-12deg); box-shadow:0 6px 0 #51281c; border-width:4px }
.heroes span:nth-child(2) { transform:translateY(-12px) scale(1.22); z-index:1 }
.heroes span:last-child { transform:rotate(12deg) }
h1 { color:#fff2bd; font-size:clamp(38px,11cqw,66px); -webkit-text-stroke:6px #522816; paint-order:stroke fill; text-shadow:0 6px #522816,0 10px 14px #47221566; margin-bottom:32px }
.menu { display:grid; gap:10px; width:min(300px,100%); margin:auto; border-radius:22px; border:3px solid #441f13; background:#50291ff5; padding:16px; box-shadow:inset 0 0 0 2px #d6994e,0 6px #351910 }
.menu button { font-size:20px; letter-spacing:2px; min-width:0 }
small { display:block; font-size:14px; margin-top:4px; overflow-wrap:anywhere; letter-spacing:0 }
.developer { margin-top:30px; font-size:14px; padding:8px 18px; background:#14352fe6; border:1px solid #f6d079; box-shadow:none }
</style>

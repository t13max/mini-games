<script setup lang="ts">
import {computed} from 'vue'
const props = defineProps<{id?: number; size?: number}>()
const images = import.meta.glob<string>('../../../assets/portraits/*.png', {
    query: '?url&no-inline',
    import: 'default',
    eager: true
})
const src = computed(() => images['../../../assets/portraits/' + (props.id === 9001 ? 1011 : props.id) + '.png'])
</script>

<template>
  <span class="portrait" :style="{width:(size??48)+'px'}" aria-hidden="true">
    <img v-if="src" :src="src" alt="" loading="lazy" decoding="async">
    <span v-else>?</span>
  </span>
</template>

<style scoped>
.portrait { display:inline-grid; place-items:center; flex:none; vertical-align:middle; aspect-ratio:1; border:2px solid #ffd270; border-radius:26%; overflow:hidden; background:radial-gradient(ellipse at bottom,#9dceb6,#37545a 80%); color:#fff5cf; box-shadow:0 0 0 1px #542e20,0 2px 2px #351b1166 }
img { display:block; width:100% }
</style>

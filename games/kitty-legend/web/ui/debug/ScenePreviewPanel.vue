<script setup lang="ts">
import {onMounted, onUnmounted, ref, watch} from 'vue'
import {OrthographicCamera, Scene, WebGLRenderer} from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {BattleEnvironment} from '../../render/BattleEnvironment.ts'
import {CharacterActor, type UnitId} from '../../render/CharacterActor.ts'
import {BATTLE_SCENES} from '../../../gameplay/defines/BattleScenes.ts'
import {RenderClock} from '../../settings/SettingsState.ts'

const props = defineProps<{unitId: UnitId; isPaused: boolean}>()
const canvas = ref<HTMLCanvasElement>()
const sceneId = ref(1)
const isTeam = ref(true)
const isVisible = ref(true)
const status = ref('')
const scene = new Scene()
const actor = new CharacterActor()
const camera = new OrthographicCamera(-6, 6, 4, -4, 0.1, 60)
const clock = new RenderClock()
let controls: OrbitControls
let renderer: WebGLRenderer
let observer: ResizeObserver
let environment: BattleEnvironment | undefined
let isDisposed = false

function resize() {
    const {clientWidth: w, clientHeight: h} = canvas.value!
    if (!w || !h) return
    const half = isTeam.value ? Math.max(5.1, (7.4 * h) / w) : Math.max(3.4, (5.1 * h) / w)
    Object.assign(camera, {left: (-half * w) / h, right: (half * w) / h, top: half, bottom: -half})
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
}

function reset() {
    camera.position.set(0, isTeam.value ? 10 : 5, 11)
    camera.zoom = 1
    controls.target.set(0, isTeam.value ? 2.1 : 1.52, 0)
    controls.update()
    resize()
}

async function loadAsync() {
    environment?.dispose()
    const next = new BattleEnvironment()
    environment = next
    scene.add(next)
    status.value = '正在加载场景...'
    reset()
    try {
        await next.loadAsync(scene, sceneId.value, isTeam.value)
        if (next === environment) status.value = ''
    } catch (error) {
        console.error(error)
        if (next === environment) status.value = '场景加载失败'
    }
}

watch([sceneId, isTeam], loadAsync)
onMounted(async () => {
    const element = canvas.value!
    try {
        renderer = new WebGLRenderer({canvas: element, antialias: true})
        renderer.setPixelRatio(clock.pixelRatio)
        renderer.shadowMap.enabled = true
        controls = new OrbitControls(camera, element)
        controls.enablePan = false
        controls.minZoom = 0.6
        controls.maxZoom = 2.5
        controls.maxPolarAngle = Math.PI * 0.46
        observer = new ResizeObserver(resize)
        observer.observe(element)
        scene.add(actor.actor)
        let previous = 0
        renderer.setAnimationLoop(time => {
            if (props.isPaused || !clock.shouldRender(time)) return
            actor.actor.visible = isVisible.value
            actor.update(Math.min(0.08, (time - previous) / 1000))
            previous = time
            renderer.render(scene, camera)
        })
        await Promise.all([loadAsync(), actor.load(props.unitId)])
    } catch (error) {
        console.error(error)
        if (!isDisposed) status.value = '无法加载预览'
    }
})
onUnmounted(() => {
    isDisposed = true
    observer?.disconnect()
    controls?.dispose()
    renderer?.setAnimationLoop(null)
    environment?.dispose()
    environment = undefined
    actor.dispose()
    renderer?.dispose()
})
</script>

<template>
  <div class="stage">
    <canvas ref="canvas" aria-label="拖动旋转场景, 滚轮或双指缩放"></canvas>
    <span v-if="status">{{ status }}</span>
  </div>
  <div class="controls">
    <select v-model="sceneId" aria-label="战斗场景">
      <option v-for="[id,name] in BATTLE_SCENES" :key="id" :value="id">{{id}} · {{name}}</option>
    </select>
    <button :aria-pressed="isTeam" @click="isTeam=!isTeam">{{isTeam?'队伍':'单挑'}}</button>
    <button :aria-pressed="isVisible" @click="isVisible=!isVisible">角色</button>
    <button @click="reset">重置视角</button>
  </div>
</template>

<style scoped>
.stage {position:relative;min-height:0;flex:1;width:100%}
canvas {position:absolute;inset:0;height:100%;width:100%;border-radius:16px;touch-action:none}
span {position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#192d33dc;color:white;padding:8px;border-radius:10px}
.controls {display:flex;align-items:center;gap:6px;width:min(100%,620px)}
button,select {font-family:inherit;font-size:clamp(12px,3.4cqw,16px);font-weight:bold;padding:9px 3px;white-space:nowrap}
select {min-width:0;flex:1.7;border:2px solid #613319;border-radius:10px;background:#ffedc4;color:#502810}
</style>

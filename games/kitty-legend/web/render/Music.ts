import {onMounted, onUnmounted, ref, watch} from 'vue'
import {preferences} from '../settings/SettingsState.ts'

const TRACKS = {
    town: [
        new URL('../../assets/audio/music/town.mp3', import.meta.url).href,
        new URL('../../assets/audio/music/afternoon.mp3', import.meta.url).href
    ],
    battle: [
        new URL('../../assets/audio/music/adventure.mp3', import.meta.url).href,
        new URL('../../assets/audio/music/finale.mp3', import.meta.url).href
    ],
    boss: [new URL('../../assets/audio/music/finale.mp3', import.meta.url).href]
}

/**
 * 当前播放场景, 战斗退出后恢复主城曲目.
 */
export const musicScene = ref<keyof typeof TRACKS>('town')

/**
 * 页面只持有一个播放器, 首次交互时解锁, 隐藏标签页时暂停.
 */
export function useMusic() {
    const player = new Audio()
    const index = {town: 0, battle: 0, boss: 0}
    let current = musicScene.value
    let gain = 0
    let timer = 0
    let isUnlocked = false
    let isDisposed = false
    function updateVolume() {
        const {masterVolume, musicVolume} = preferences.value
        player.volume = gain * masterVolume * musicVolume
    }
    function resume() {
        if (!isUnlocked || document.hidden || !player.paused) return
        void player.play().catch((error: DOMException) => {
            if (isDisposed || error.name === 'AbortError') return
            if (error.name === 'NotAllowedError') isUnlocked = false
            else console.error('背景音乐播放失败', error)
        })
    }
    function switchTrack() {
        current = musicScene.value
        player.pause()
        player.src = TRACKS[current][index[current]]!
        updateVolume()
        resume()
    }
    function fade() {
        clearInterval(timer)
        if (!isUnlocked) return
        timer = window.setInterval(() => {
            if (current !== musicScene.value) {
                gain = Math.max(0, gain - 0.06)
                if (!gain) switchTrack()
            } else {
                gain = Math.min(1, gain + 0.04)
                if (gain === 1) clearInterval(timer)
            }
            updateVolume()
        }, 25)
    }
    function unlock() {
        if (isUnlocked) return
        isUnlocked = true
        if (!player.src || current !== musicScene.value) switchTrack()
        else resume()
        fade()
    }
    function visibility() {
        if (document.hidden) player.pause()
        else resume()
    }
    player.onended = () => {
        index[current] = (index[current] + 1) % TRACKS[current].length
        gain = 0
        switchTrack()
        fade()
    }
    watch(preferences, updateVolume)
    watch(musicScene, fade)
    onMounted(() => {
        document.addEventListener('pointerdown', unlock)
        document.addEventListener('keydown', unlock)
        document.addEventListener('visibilitychange', visibility)
    })
    onUnmounted(() => {
        isDisposed = true
        document.removeEventListener('pointerdown', unlock)
        document.removeEventListener('keydown', unlock)
        document.removeEventListener('visibilitychange', visibility)
        clearInterval(timer)
        player.onended = null
        player.pause()
        player.removeAttribute('src')
        player.load()
        musicScene.value = 'town'
    })
}

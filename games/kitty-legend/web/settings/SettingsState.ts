import {computed, shallowRef, ref} from 'vue'
import {SettingsData} from '../../gameplay/settings/SettingsData.ts'
import {SettingsManager} from '../../gameplay/settings/SettingsManager.ts'

const key = 'mini-games:kitty-legend:settings'

function createDefaults() {
    const defaults = new SettingsData()
    defaults.isMonochrome = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    return defaults
}

/**
 * 当前浏览器设置服务.
 */
export const settings = SettingsManager.inst().setStorage(
    {
        read: () => localStorage.getItem(key),
        write: text => localStorage.setItem(key, text)
    },
    createDefaults
)
settings.initialize()
/**
 * 供界面订阅的设置快照.
 */
export const preferences = shallowRef(settings.settingsData())

// 链接只影响本次预览, 手动切换或重置后以保存的设置为准.
const hasMonochromePreview = ref(new URLSearchParams(location.search).get('mono') === '1')
/**
 * 当前页面实际使用的黑白模式.
 */
export const isMonochrome = computed(() => hasMonochromePreview.value || preferences.value.isMonochrome)

/**
 * 保存显示偏好后退出临时预览.
 */
export function toggleMonochrome() {
    settings.update({isMonochrome: !isMonochrome.value})
    hasMonochromePreview.value = false
}

/**
 * 恢复本机默认设置并退出临时预览.
 */
export function resetSettings() {
    settings.reset()
    hasMonochromePreview.value = false
}

settings.subscribe(() => {
    preferences.value = settings.settingsData()
})
/**
 * 当前显示帧率.
 */
export const framesPerSecond = ref(0)

/**
 * 只限制表现层刷新频率, 战斗逻辑保持固定 Tick.
 */
export class RenderClock {
    private next = 0

    private sampleStart = 0

    private frames = 0

    /**
     * 根据显示器时间戳累计帧间隔, 避免分数毫秒舍入导致帧率减半.
     */
    shouldRender(time: number) {
        const fps = settings.values.targetFrameRate
        if (fps > 0 && time + 0.5 < this.next) return false
        const step = fps > 0 ? 1000 / fps : 0
        this.next = (this.next && time - this.next < step ? this.next : time) + step
        if (settings.values.showFps) {
            if (!this.sampleStart) this.sampleStart = time
            this.frames++
            const duration = time - this.sampleStart
            if (duration >= 500) {
                framesPerSecond.value = Math.round((this.frames * 1000) / duration)
                this.frames = 0
                this.sampleStart = time
            }
        } else {
            this.frames = 0
            this.sampleStart = 0
        }
        return true
    }

    /**
     * 按渲染比例和设备像素比计算实际像素密度.
     */
    get pixelRatio() {
        return Math.min(devicePixelRatio, 2) * settings.values.renderScale
    }
}

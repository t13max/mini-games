import {settings} from '../settings/SettingsState.ts'
import {CombatReportEventType} from '../../gameplay/combat/report/CombatReportEventType.ts'

const sources = {
    arrow: new URL('../../assets/audio/combat/poly_shoot_arrow.wav', import.meta.url).href,
    damage: new URL('../../assets/audio/combat/poly_explosion_fireball2.wav', import.meta.url).href,
    heal: new URL('../../assets/audio/combat/poly_shoot_crystal.wav', import.meta.url).href,
    ultimate: new URL('../../assets/audio/combat/poly_explosion_shockwave.wav', import.meta.url).href
}

type Sound = keyof typeof sources

/**
 * 战报音效. 同一时刻的群体命中只播放一次, 复用音频元素并限制最大并发.
 */
export class BattleAudio {
    private readonly clips = new Map<Sound, HTMLAudioElement>()

    private lastTime = -Infinity

    /**
     * 音频只由表现层触发. 浏览器禁止自动播放时战斗继续.
     */
    play(type: CombatReportEventType, ultimate: boolean, missed: boolean, value: number) {
        const volume = settings.values.masterVolume * settings.values.sfxVolume
        if (!volume || missed) return
        let sound: Sound
        switch (type) {
            case CombatReportEventType.ProjectileLaunched:
                sound = 'arrow'
                break
            case CombatReportEventType.SkillCast:
                if (!ultimate) return
                sound = 'ultimate'
                break
            case CombatReportEventType.Heal:
                if (value <= 0) return
                sound = 'heal'
                break
            case CombatReportEventType.Damage:
                if (value <= 0) return
                sound = 'damage'
                break
            default:
                return
        }
        const now = performance.now()
        if (now - this.lastTime < 115) return
        this.lastTime = now
        let clip = this.clips.get(sound)
        if (!clip) {
            clip = new Audio(sources[sound])
            this.clips.set(sound, clip)
        }
        clip.volume = volume * (sound === 'ultimate' ? 0.26 : 0.13)
        clip.currentTime = 0
        void clip.play().catch(() => {})
    }

    /**
     * 暂停或跳过回放时同步停止声音.
     */
    stop() {
        for (const clip of this.clips.values()) clip.pause()
    }

    /**
     * 停止播放并释放音频资源.
     */
    dispose() {
        this.stop()
        for (const clip of this.clips.values()) {
            clip.removeAttribute('src')
            clip.load()
        }
        this.clips.clear()
    }
}

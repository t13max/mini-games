import type {CombatTables} from '../../gameplay/combat/scenario/CombatScenario.ts'
import type {runCombat} from '../../gameplay/combat/scenario/CombatFactory.ts'
import {TipsType} from '../../gameplay/combat/tips/TipsType.ts'
import {CombatReportEventType as EventType} from '../../gameplay/combat/report/CombatReportEventType.ts'
import {settings} from '../settings/SettingsState.ts'
import definitions from '../../assets/audio/combat/sounds.json'

type Entry = ReturnType<typeof runCombat>['Report']['Entries'][number]
const FILES = import.meta.glob<string>('../../assets/audio/combat/*.wav', {
    eager: true,
    import: 'default',
    query: '?url'
})
const SOUNDS = new Map(
    Object.entries(definitions).map(([key, definition]) => [
        key,
        {
            ...definition,
            urls: definition.files.map(file => {
                const url = FILES['../../assets/audio/combat/' + file]
                if (!url) throw Error('音效文件缺失 ' + file)
                return url
            })
        }
    ])
)

/**
 * 预先检查模板中的音效键, 战报回放只查表.
 */
export class BattleAudio {
    private readonly casts = new Map<number, string>()

    private readonly impacts = new Map<number, string>()

    private readonly launches = new Map<number, string>()

    private readonly hits = new Map<number, string>()

    private readonly clips = new Map<string, HTMLAudioElement>()

    private readonly last = new Map<string, number>()

    private readonly priorities = new Map<HTMLAudioElement, number>()

    private readonly shots = new Set<number>()

    constructor(tables: CombatTables) {
        for (const row of tables.SkillTemplate) this.casts.set(row.Id, row.CastSound)
        for (const row of tables.ImpactTemplate) this.impacts.set(row.Id, row.Sound)
        for (const row of tables.ProjectileTemplate) {
            this.launches.set(row.Id, row.LaunchSound)
            this.hits.set(row.Id, row.ImpactSound)
        }
        for (const catalog of [this.casts, this.impacts, this.launches, this.hits]) {
            for (const key of catalog.values()) if (key && !SOUNDS.has(key)) throw Error('未知音效 ' + key)
        }
    }

    /**
     * 弹道命中与同一行动的普通命中共用一次声音.
     */
    apply(event: Entry, hasWon: boolean, isUltimate = false) {
        switch (event.EventType) {
            case EventType.SkillCast:
                return this.play(this.casts.get(event.SkillId), isUltimate)
            case EventType.ProjectileLaunched:
                this.shots.add(event.ActionId)
                return this.play(this.launches.get(event.ProjectileTemplateId))
            case EventType.ProjectileHit:
                return this.play(this.hits.get(event.ProjectileTemplateId))
            case EventType.Impact:
                if (!this.shots.has(event.ActionId)) this.play(this.impacts.get(event.ImpactId))
                break
            case EventType.Damage:
                if (event.Missed) this.play('dodge')
                else if (event.Critical && event.Value > 0) this.play('critical')
                break
            case EventType.Tips:
                if (event.TipsType === TipsType.ShieldBlock) this.play('shield')
                break
            case EventType.Heal:
                if (event.Value > 0) this.play('heal')
                break
            case EventType.UnitDied:
                this.play('death')
                break
            case EventType.CombatFinished:
                this.play(hasWon ? 'victory' : 'loss', true)
        }
    }

    /**
     * 按音效组限频. 变体和音高只影响表现, 不消耗战斗随机数.
     */
    play(key: string | undefined, isImportant = false) {
        const volume = settings.values.masterVolume * settings.values.sfxVolume
        if (!key || !volume) return
        const sound = SOUNDS.get(key)!
        const now = performance.now()
        if (now - (this.last.get(key) ?? -Infinity) < sound.interval) return
        const url = sound.urls[Math.floor(Math.random() * sound.urls.length)]!
        let clip = this.clips.get(url)
        if (!clip) {
            clip = new Audio(url)
            this.clips.set(url, clip)
        }
        const priority = isImportant ? 2 : sound.priority
        const active = [...this.clips.values()].filter(item => !item.paused && item !== clip)
        if (active.length >= 8) {
            const target = active.sort((a, b) => this.priorities.get(a)! - this.priorities.get(b)!)[0]!
            if (this.priorities.get(target)! >= priority) return
            target.pause()
        }
        this.priorities.set(clip, priority)
        this.last.set(key, now)
        clip.volume = volume * sound.volume
        clip.preservesPitch = false
        clip.playbackRate = 1 + (Math.random() - 0.5) * sound.pitch
        clip.currentTime = 0
        void clip.play().catch((error: DOMException) => {
            if (error.name !== 'AbortError' && error.name !== 'NotAllowedError')
                console.error('音效播放失败', url, error)
        })
    }

    /**
     * 暂停时保留当前行动的弹道标记.
     */
    stop() {
        for (const clip of this.clips.values()) clip.pause()
        this.last.clear()
    }

    /**
     * 跳转和重播时清空行动记录.
     */
    reset() {
        this.stop()
        this.shots.clear()
    }

    /**
     * 关闭战斗或预览时释放音频.
     */
    dispose() {
        this.reset()
        for (const clip of this.clips.values()) {
            clip.removeAttribute('src')
            clip.load()
        }
        this.clips.clear()
        this.priorities.clear()
    }
}

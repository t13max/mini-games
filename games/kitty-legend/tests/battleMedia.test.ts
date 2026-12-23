import {expect, it, vi, afterEach} from 'vitest'
import {getVanillaTables} from '../gameplay/template/TemplateManager.ts'
import {EffectCatalog, effectStyle} from '../web/render/EffectCatalog.ts'
import {BattleAudio} from '../web/render/BattleAudio.ts'
import {runCombat} from '../gameplay/combat/scenario/CombatFactory.ts'
import {CombatReportEventType} from '../gameplay/combat/report/CombatReportEventType.ts'
import ranged from '../tools/battles/ranged.json'

vi.mock('../web/settings/SettingsState.ts', () => ({settings: {values: {masterVolume: 1, sfxVolume: 1}}}))

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

it('检查所有原版资源, 拒绝仅文件名相似的路径和错误音效键', () => {
    const tables = getVanillaTables()
    const catalog = new EffectCatalog(tables)
    expect(catalog.models.size).toBe(tables.ProjectileTemplate.length)
    expect(catalog.casts.size).toBeGreaterThan(0)
    expect(() => effectStyle('missing/ShieldBlue.json', 1)).toThrow('未知特效')
    expect(
        () => new BattleAudio({...tables, SkillTemplate: [{...tables.SkillTemplate[0]!, CastSound: 'missing'}]})
    ).toThrow('未知音效')
})

it('同组限频不阻断大招, 暂停与重播释放播放状态', () => {
    const play = vi.fn(async () => {})
    const pause = vi.fn()
    const remove = vi.fn()
    vi.stubGlobal(
        'Audio',
        class {
            play = play

            pause = pause

            removeAttribute = remove

            load = vi.fn()
        }
    )
    vi.spyOn(performance, 'now').mockReturnValue(50)
    const audio = new BattleAudio(getVanillaTables())
    audio.play('bow')
    audio.play('bow')
    audio.play('power')
    expect(play).toHaveBeenCalledTimes(2)
    audio.reset()
    expect(pause).toHaveBeenCalledTimes(2)
    audio.play('bow')
    expect(play).toHaveBeenCalledTimes(3)
    audio.dispose()
    expect(remove).toHaveBeenCalledWith('src')
})

it('弹道发射和命中读取各自配置, 不重复播放同一行动的普通命中', () => {
    const tables = getVanillaTables()
    const audio = new BattleAudio(tables)
    const play = vi.spyOn(audio, 'play').mockImplementation(() => {})
    const entry = runCombat(ranged).Report.Entries.find(
        row => row.EventType === CombatReportEventType.ProjectileLaunched
    )!
    const projectile = tables.ProjectileTemplate.find(row => row.Id === entry.ProjectileTemplateId)!
    audio.apply(entry, false)
    audio.apply({...entry, EventType: CombatReportEventType.ProjectileHit}, false)
    audio.apply({...entry, EventType: CombatReportEventType.Impact}, false)
    expect(play.mock.calls).toEqual([[projectile.LaunchSound], [projectile.ImpactSound]])
})

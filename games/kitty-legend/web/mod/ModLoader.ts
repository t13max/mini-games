import './ModDiscovery.ts'
import {createModManager} from '../../core/mod/ModRegistry.ts'
import {GameSession} from '../../core/GameSession.ts'
import {settings} from '../settings/SettingsState.ts'
import {parseZip} from '../../core/mod/ContentMod.ts'
import {TemplateManager} from '../../core/template/TemplateManager.ts'
import type {Tables} from '../../core/template/TemplateRegistry.ts'

const files = import.meta.glob<string>('../../mods/vanilla/tables/*.json', {
    query: '?url&no-inline',
    import: 'default',
    eager: true
})

/**
 * 只在启用数据 Mod 时加载完整原版配置, 不让大厅或普通预览预载所有表.
 */
export async function prepareModsAsync(archives: Uint8Array[]) {
    const packs = archives.map((bytes, index) => parseZip(bytes, 'Mod-' + index + '.zip'))
    const pairs = await Promise.all(
        Object.entries(files).map(async ([path, url]) => {
            const response = await fetch(url)
            if (!response.ok) throw Error('读取配置失败 ' + path)
            const name = path.slice(path.lastIndexOf('/') + 1, -5)
            return [name, await response.json()] as const
        })
    )
    const base = Object.fromEntries(pairs) as Tables
    return (entries: unknown) => {
        const templates = new TemplateManager(base, packs, entries, settings.modOrder)
        templates.initialize()
        const snapshot = templates.content
        const manifests = snapshot.manifests.filter(manifest => manifest.sdk)
        if (manifests.length) {
            // 用隔离的空存档验证注册冲突, 失败时不替换已安装组合.
            const session = new GameSession(
                {load: () => null, save: () => {}, now: () => 0},
                'Preview',
                snapshot.tables
            )
            const manager = createModManager(
                session,
                snapshot.manifests.map(manifest => (manifest.sdk ? manifest : {...manifest, entry: undefined}))
            )
            try {
                session.gm.initialize()
                manager.initialize()
            } finally {
                manager.shutdown()
                session.gm.shutdown()
            }
        }
        return snapshot
    }
}

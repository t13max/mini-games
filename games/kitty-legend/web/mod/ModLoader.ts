import './ModDiscovery.ts'
import {settings} from '../settings/SettingsState.ts'
import {parseZip} from '../../core/mod/ContentMod.ts'
import {buildContent} from '../../core/template/TemplateManager.ts'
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
    return (entries: unknown) => buildContent(base, packs, entries, settings.settingsData().modOrder)
}

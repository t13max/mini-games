import './ModDiscovery.ts'
import {settings} from '../settings/SettingsState.ts'
import {parseZip} from '../../gameplay/mod/ModLoader.ts'
import {prepareModsAsync} from '../../gameplay/mod/ModManager.ts'

/**
 * 使用与命令行相同的原版配置预检扩展包.
 */
export function prepareArchivesAsync(archives: Uint8Array[], entries: unknown) {
    const packs = archives.map((bytes, index) => parseZip(bytes, 'Mod-' + index + '.zip'))
    return prepareModsAsync(packs, entries, settings.settingsData().modOrder)
}

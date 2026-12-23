import {registerModEntry, type ModConstructor} from '../../gameplay/mod/ModManager.ts'

// 构建时只收集项目内可信目录. 外部包由装配阶段读取自身入口.
const manifests = import.meta.glob<{id: string; entry?: string}>(
    ['../../example-mods/*/mod.json', '../../trusted-mods/*/mod.json'],
    {eager: true, import: 'default'}
)
const modules = import.meta.glob<Record<string, ModConstructor>>(
    ['../../example-mods/*/*Mod.{ts,js}', '../../trusted-mods/*/*Mod.{ts,js}'],
    {eager: true}
)
const cleanup: Array<() => void> = []
for (const [path, manifest] of Object.entries(manifests)) {
    if (!manifest.entry || /\.[jt]s$/i.test(manifest.entry)) continue
    const base = path.slice(0, -'mod.json'.length) + manifest.entry
    const entry = (modules[base + '.ts'] ?? modules[base + '.js'])?.[manifest.entry]
    if (typeof entry !== 'function') throw Error('未找到可信入口 ' + base)
    cleanup.push(registerModEntry(manifest.id, manifest.entry, entry))
}
if (import.meta.hot) import.meta.hot.dispose(() => cleanup.forEach(release => release()))

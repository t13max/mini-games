import {ScriptMod} from './ScriptMod.ts'
import type {CombatAssembly} from '../registry/RegistryAttributes.ts'
import {ModManager, type ModManifest} from './ModManager.ts'
import type {GameSession} from '../GameSession.ts'
import type {IMod} from './IMod.ts'

/**
 * 由宿主发现的可信入口构造函数.
 */
export interface ModConstructor {
    /**
     * 可信入口可选声明的效果工厂. 不从压缩包执行脚本.
     */
    readonly combat?: CombatAssembly

    new (manifest: ModManifest, context: GameSession): IMod
}

/**
 * 仅允许清单选择与其 ID 对应的预编译入口. 不将外部路径作为模块执行.
 */
const entries = new Map<string, ModConstructor>()

/**
 * 宿主登记可信的预编译入口. 返回的释放函数只移除当前登记.
 */
export function registerModEntry(id: string, entry: string, type: ModConstructor) {
    const key = id + '/' + entry
    if (!/^[a-z0-9._-]+$/i.test(id) || !entry || entries.has(key)) throw Error('代码入口无效或重复')
    entries.set(key, type)
    return () => {
        if (entries.get(key) === type) entries.delete(key)
    }
}

/**
 * 在解析阶段和创建实例前共用校验, 未知入口不能作为纯数据包静默加载.
 */
export function resolveEntry(manifest: ModManifest): ModConstructor | undefined {
    if (manifest.sdk !== undefined) {
        if (manifest.sdk !== 'logic.js' || manifest.entry) throw Error('Mod SDK 入口无效')
        return ScriptMod
    }
    if (manifest.entry === undefined || manifest.entry === '') return
    const entry = entries.get(manifest.id + '/' + manifest.entry)
    if (typeof manifest.entry !== 'string' || !entry) throw Error('未注册的 Mod 代码入口')
    return entry
}

/**
 * 配置已按依赖顺序完成合并. 逻辑沿用同一顺序, 每次会话创建独立实例.
 */
export function createModManager(context: GameSession, manifests: readonly ModManifest[] = []) {
    return new ModManager(
        manifests.map(manifest => {
            const Entry = resolveEntry(manifest)
            return {manifest, instance: Entry && new Entry(manifest, context)}
        }),
        manifests.map(manifest => manifest.id)
    )
}

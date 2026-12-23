import {transactionAsync} from '../storage/IndexedDbStorage.ts'
import {ref, shallowRef} from 'vue'
import type {PreparedMods} from '../../gameplay/mod/ModManager.ts'

/**
 * 当前启用的扩展组合. 验证与事务均完成后才替换.
 */
export const content = shallowRef<PreparedMods>()
/**
 * 本浏览器中是否有可恢复的扩展包.
 */
export const hasInstalled = ref(false)

interface ModState {
    enabled: boolean

    archives: Uint8Array[]

    entries: Record<string, number>

    revision: number
}
/**
 * 已启用的包无法恢复时仍允许用户切回原版.
 */
export const enabled = ref(false)
let revision = 0

function state(value: unknown): ModState {
    if (value === undefined) return {enabled: false, archives: [], entries: {}, revision: 0}
    const record = value as ModState
    if (
        !Number.isSafeInteger(record.revision) ||
        !Array.isArray(record.archives) ||
        typeof record.enabled !== 'boolean' ||
        !record.entries ||
        typeof record.entries !== 'object'
    )
        throw Error('扩展记录损坏, 请保留原数据')
    return record
}

/**
 * 恢复上次启用的 ZIP 组合. 停用时保留文件与稳定 ID.
 */
export async function restoreModsAsync() {
    const saved = await transactionAsync('mods', state)
    revision = saved.revision
    hasInstalled.value = saved.archives.length > 0
    enabled.value = saved.enabled
    if (saved.enabled) {
        const {prepareArchivesAsync} = await import('./ModLoader.ts')
        content.value = await prepareArchivesAsync(saved.archives, saved.entries)
    }
}

/**
 * ZIP 和配置在事务外读取. 提交前核对修订号, 防止两个标签页相互覆盖.
 */
export async function changeModsAsync(mode: 'install' | 'enable' | 'disable', files: File[]) {
    const saved = await transactionAsync('mods', state)
    if (saved.revision !== revision) throw Error('其他页面已修改 Mod, 请刷新')
    const archives =
        mode === 'install'
            ? await Promise.all(files.map(async file => new Uint8Array(await file.arrayBuffer())))
            : saved.archives
    let next
    if (mode !== 'disable') {
        if (!archives.length) throw Error('请选择 ZIP')
        const {prepareArchivesAsync} = await import('./ModLoader.ts')
        next = await prepareArchivesAsync(archives, saved.entries)
    }
    const nextState = {
        enabled: !!next,
        entries: next?.index.snapshot() ?? saved.entries,
        archives,
        revision: revision + 1
    }
    await transactionAsync('mods', (value, put) => {
        if (state(value).revision !== saved.revision) throw Error('其他页面已修改 Mod, 请刷新')
        put(nextState)
    })
    revision = nextState.revision
    enabled.value = nextState.enabled
    content.value = next
    hasInstalled.value = archives.length > 0
}

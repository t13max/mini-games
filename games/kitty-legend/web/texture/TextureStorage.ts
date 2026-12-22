import {shallowRef} from 'vue'
import {CacheRegistry} from '../../core/cache/CacheRegistry.ts'
import {ZipFileProvider} from '../../core/io/ZipFileProvider.ts'
import {ItemSpriteCache} from '../../core/texture/ItemSpriteCache.ts'
import {UISpriteCache} from '../../core/texture/UISpriteCache.ts'
import {TexturePackManager} from '../../core/texture/TexturePackManager.ts'
import {settings} from '../settings/SettingsState.ts'
import {transactionAsync} from '../storage/IndexedDbStorage.ts'

interface Archive {
    name: string

    bytes: Uint8Array
}
const caches = new CacheRegistry()
/**
 * 当前启用的材质包管理器.
 */
export const texturePacks = new TexturePackManager(settings, caches)
const ui = new UISpriteCache(caches, texturePacks)
const items = new ItemSpriteCache(caches, texturePacks)
ui.initialize()
items.initialize()
const itemLookup = shallowRef((id: number) => items.get(id))

texturePacks.onChanged(() => {
    itemLookup.value = id => items.get(id)
    document.documentElement.toggleAttribute('data-custom-buttons', ui.has('button_normal'))
    const root = document.documentElement.style
    for (const name of ['background', 'button_normal', 'panel_main']) {
        const url = ui.get(name)
        if (url) root.setProperty('--kitty-' + name, 'url("' + url + '")')
        else root.removeProperty('--kitty-' + name)
    }
})

/**
 * 修改包后重新计算道具图标.
 */
export function itemImage(id: number) {
    return itemLookup.value(id)
}

async function prepareAsync(archives: Archive[]) {
    const providers = archives.map(
        ({name, bytes}) =>
            new ZipFileProvider(
                name,
                bytes,
                path => path === 'pack.json' || /^textures\/(ui|item)\/[^/]+\.png(\.mcmeta)?$/i.test(path)
            )
    )
    const check = new TexturePackManager(settings, new CacheRegistry(), providers)
    check.initialize()
    const signature = [137, 80, 78, 71, 13, 10, 26, 10]
    let pixels = 0
    for (const provider of providers) {
        for (const dir of ['textures/ui', 'textures/item']) {
            for (const file of provider.getFiles(dir)) {
                if (!/\.png$/i.test(file)) continue
                const data = provider.openRead(dir + '/' + file)
                if (data.length < 24 || !signature.every((value, index) => value === data[index]))
                    throw Error('不是 PNG 图片 ' + file)
                const header = new DataView(data.buffer, data.byteOffset, data.byteLength)
                pixels += header.getUint32(16) * header.getUint32(20)
                if (pixels > 32 * 1024 * 1024) throw Error('材质包总像素过大')
                const bitmap = await createImageBitmap(new Blob([data.slice()], {type: 'image/png'}))
                bitmap.close()
            }
        }
    }
    return providers
}

/**
 * 从当前浏览器恢复上次导入的材质包.
 */
export async function restoreTexturesAsync() {
    const archives = await transactionAsync('textures', value => (value ?? []) as Archive[])
    texturePacks.scanPacks(await prepareAsync(archives))
}

/**
 * 验证全部图片后原子替换整组 ZIP. 文件顺序也是覆盖优先级.
 */
export async function installTexturesAsync(files: File[]) {
    if (files.reduce((sum, file) => sum + file.size, 0) > 32 * 1024 * 1024)
        throw Error('请选择总计不超过 32 MiB 的材质包')
    const archives = await Promise.all(
        files.map(async file => ({name: file.name, bytes: new Uint8Array(await file.arrayBuffer())}))
    )
    const providers = await prepareAsync(archives)
    await transactionAsync('textures', (_, put) => put(archives))
    texturePacks.scanPacks(providers)
    texturePacks.setActivePacks(texturePacks.availablePacks.map(pack => pack.id))
}

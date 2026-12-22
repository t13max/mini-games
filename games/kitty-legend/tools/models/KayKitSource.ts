import {readFile, readdir} from 'node:fs/promises'
import {join, parse, sep, resolve} from 'node:path'

// 只保留角色, 动作和当前战场用到的场景部件.
const scenes = new Set([
    'pillar_decorated',
    'barrel_large',
    'crates_stacked',
    'torch_lit',
    'banner_shield_red',
    'banner_shield_blue',
    'Tree_1_A_Color1',
    'Tree_2_A_Color1',
    'Bush_1_A_Color1',
    'Bush_2_B_Color1'
])

/**
 * 只索引本机素材路径, 在导出时按需读取原文件.
 */
export async function indexModelsAsync(root: string) {
    const sources = new Set<string>()
    for (const pack of await readdir(root, {withFileTypes: true})) {
        if (!pack.isDirectory() || !pack.name.startsWith('KayKit ')) continue
        const scene = /^KayKit (Dungeon Remastered|Forest Nature Pack)/.test(pack.name)
        if (!scene && !/^KayKit (Adventurers|Skeletons|Mystery Monthly|Character Animations)/.test(pack.name)) continue
        const folder = join(root, pack.name)

        for (const file of await readdir(folder, {recursive: true, encoding: 'utf8'})) {
            const key = pack.name + '/' + file.split(sep).join('/')
            if (
                key.endsWith('/textures/orc_texture_A.png') ||
                (/\.gl(tf|b)$/i.test(file) && (!scene || scenes.has(parse(file).name)))
            )
                sources.add(key)
        }
    }
    return sources
}

/**
 * 限制 glTF 外部引用在当前素材包内.
 */
export function readAssetAsync(root: string, model: string, resource = model) {
    const folder = resolve(root, model.split('/')[0]!)
    const file = resolve(root, resource)
    if (!file.startsWith(folder + sep)) throw Error('资源引用越界 ' + resource)
    return readFile(file)
}

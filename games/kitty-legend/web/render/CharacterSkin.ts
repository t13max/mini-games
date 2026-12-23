import {Mesh, MeshStandardMaterial, type Object3D, SRGBColorSpace, Texture, TextureLoader} from 'three'
import catalog from '../../assets/characters/catalog.json'

const CONFIGS = import.meta.glob<{name: string; material: string}>('../../assets/characters/*/skins/*/skin.json', {
    eager: true,
    import: 'default'
})
const TEXTURES = import.meta.glob<string>('../../assets/characters/*/skins/*/*.png', {
    eager: true,
    import: 'default',
    query: '?url&no-inline'
})

/**
 * 按模型目录发现皮肤, 目录名作为稳定标识.
 */
export function characterSkins(unitId: number) {
    const model = catalog.find(row => row.id === unitId)?.model
    const prefix = '../../assets/characters/' + model?.split('/')[0] + '/skins/'
    return Object.entries(CONFIGS)
        .filter(([path]) => path.startsWith(prefix))
        .map(([path, config]) => {
            const folder = path.slice(0, -'skin.json'.length)
            const diffuse = TEXTURES[folder + 'diffuse.png']
            if (!diffuse || !config.name || !config.material) throw Error('皮肤配置或基础贴图缺失 ' + path)
            return {
                ...config,
                id: folder.slice(prefix.length, -1),
                diffuse,
                emissive: TEXTURES[folder + 'emissive.png']
            }
        })
}

/**
 * 同一套贴图可供本体和手持物的同名材质共用.
 */
export type CharacterSkin = ReturnType<typeof characterSkins>[number]

/**
 * 只在用户选择后解码贴图. 加载失败时保留当前皮肤.
 */
export async function loadSkinAsync(actor: Object3D, skin: CharacterSkin) {
    const materials = new Set<MeshStandardMaterial>()
    actor.traverse(node => {
        if (!(node instanceof Mesh)) return
        for (const material of [node.material].flat()) {
            if (material instanceof MeshStandardMaterial && material.name === skin.material) materials.add(material)
        }
    })
    if (!materials.size) throw Error('模型缺少皮肤材质 ' + skin.material)
    const loader = new TextureLoader()
    const textures: Texture[] = []
    async function loadAsync(url: string) {
        const texture = await loader.loadAsync(url)
        textures.push(texture)
        texture.flipY = false
        texture.colorSpace = SRGBColorSpace
        return texture
    }
    function dispose() {
        for (const texture of textures) texture.dispose()
    }
    try {
        const diffuse = await loadAsync(skin.diffuse)
        const emissive = skin.emissive ? await loadAsync(skin.emissive) : null
        return {
            dispose,
            apply() {
                const restore = Array.from(materials, material => {
                    const {map, emissiveMap} = material
                    const color = material.emissive.clone()
                    material.map = diffuse
                    material.emissiveMap = emissive
                    material.emissive.set(emissive ? 0xffffff : 0)
                    material.needsUpdate = true
                    return () => {
                        material.map = map
                        material.emissiveMap = emissiveMap
                        material.emissive.copy(color)
                        material.needsUpdate = true
                    }
                })
                return () => {
                    for (const reset of restore) reset()
                    dispose()
                }
            }
        }
    } catch (error) {
        dispose()
        throw error
    }
}

import {afterEach, expect, it, vi} from 'vitest'
import {Group, Mesh, MeshStandardMaterial, Texture, TextureLoader, SRGBColorSpace} from 'three'
import {characterSkins, loadSkinAsync} from '../web/render/CharacterSkin.ts'

afterEach(() => {
    vi.restoreAllMocks()
})

it('骑士本体和武器共享皮肤, 还原时仅释放皮肤贴图', async () => {
    const skin = characterSkins(1001).find(item => item.id === 'dark-gold')!
    expect(skin.name).toBe('暗金神话')
    expect(skin.emissive).toBeTruthy()
    const actor = new Group()
    const body = new MeshStandardMaterial({name: 'knight', map: new Texture()})
    const sword = body.clone()
    const other = new MeshStandardMaterial()
    actor.add(new Mesh(undefined, body), new Mesh(undefined, [sword, other]))
    const original = body.map
    const diffuse = new Texture()
    const emissive = new Texture()
    const release = vi.spyOn(diffuse, 'dispose')
    const releaseLight = vi.spyOn(emissive, 'dispose')
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValueOnce(diffuse).mockResolvedValueOnce(emissive)
    const loaded = await loadSkinAsync(actor, skin)
    const restore = loaded.apply()
    expect(body.map).toBe(diffuse)
    expect(sword.map).toBe(diffuse)
    expect(sword.emissiveMap).toBe(emissive)
    expect(other.map).toBeNull()
    expect(diffuse.flipY).toBe(false)
    expect(emissive.colorSpace).toBe(SRGBColorSpace)
    restore()
    expect(body.map).toBe(original)
    expect(sword.map).toBe(original)
    expect(sword.emissiveMap).toBeNull()
    expect(release).toHaveBeenCalledTimes(1)
    expect(releaseLight).toHaveBeenCalledTimes(1)
})

it('自发光贴图加载失败时保留原材质并释放基础贴图', async () => {
    const skin = characterSkins(1001).find(item => item.id === 'dark-gold')!
    const material = new MeshStandardMaterial({name: skin.material})
    const diffuse = new Texture()
    const release = vi.spyOn(diffuse, 'dispose')
    vi.spyOn(TextureLoader.prototype, 'loadAsync')
        .mockResolvedValueOnce(diffuse)
        .mockRejectedValueOnce(Error('加载失败'))
    await expect(loadSkinAsync(new Mesh(undefined, material), skin)).rejects.toThrow('加载失败')
    expect(material.map).toBeNull()
    expect(release).toHaveBeenCalledOnce()
})

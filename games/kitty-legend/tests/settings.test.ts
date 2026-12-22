import {expect, it} from 'vitest'
import {zipSync, strToU8} from 'fflate'
import {SettingsManager} from '../core/settings/SettingsManager.ts'
import {CacheRegistry} from '../core/cache/CacheRegistry.ts'
import {TexturePackManager} from '../core/texture/TexturePackManager.ts'
import {ZipFileProvider} from '../core/io/ZipFileProvider.ts'

it('设置按原版默认值加载, 限制范围, 写入失败时回退', () => {
    let json = '{"renderScale":2,"masterVolume":-1}'
    let fail = false
    const settings = new SettingsManager({
        read: () => json,
        write: value => {
            if (fail) throw Error('只读')
            json = value
        }
    })
    settings.initialize()
    expect(settings.settingsData()).toMatchObject({
        renderScale: 1,
        targetFrameRate: 60,
        mouseSensitivity: 2,
        masterVolume: 0,
        autoJump: true
    })
    settings.setRenderScale(0.1)
    expect(JSON.parse(json).renderScale).toBe(0.3)
    fail = true
    expect(() => settings.setRenderScale(1)).toThrow('只读')
    expect(settings.renderScale).toBe(0.3)
    fail = false
    settings.reset()
    expect(settings.renderScale).toBe(1)
})

it('材质包优先级, 元数据, 无效包回滚及缓存释放', () => {
    const settings = new SettingsManager({read: () => null, write: () => {}})
    const cache = new CacheRegistry()
    let cleared = 0
    cache.register(() => cleared++)
    const pack = (name: string, value: number) =>
        new ZipFileProvider(
            name + '.zip',
            zipSync({
                'pack.json': strToU8(JSON.stringify({name, textureSize: value * 64})),
                'textures/ui/panel_main.png': new Uint8Array([value]),
                'textures/ui/panel_main.png.mcmeta': new Uint8Array([value + 1])
            })
        )
    const a = pack('a', 1),
        b = pack('b', 2)
    const manager = new TexturePackManager(settings, cache, [a, b])
    manager.initialize()
    const image = () => manager.getMergedTextures('textures/ui').get('panel_main')!
    expect(image().png[0]).toBe(1)
    manager.setActivePacks(['b', 'a'])
    expect(image().meta?.[0]).toBe(3)
    expect(manager.getPreferredTextureSize()).toBe(128)
    expect(() => manager.scanPacks([a, a])).toThrow('重复')
    expect(image().png[0]).toBe(2)
    manager.applySingle('default')
    expect(manager.activePacks).toEqual([])
    expect(cleared).toBe(3)
})

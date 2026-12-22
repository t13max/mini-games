import {expect, it} from 'vitest'
import {SettingsManager} from '../core/settings/SettingsManager.ts'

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

it('忽略历史设置中的未知字段并保留 Mod 顺序', () => {
    let json = JSON.stringify({texturePacks: ['old'], modOrder: ['amber'], targetFrameRate: 30})
    const settings = new SettingsManager({
        read: () => json,
        write: value => {
            json = value
        }
    })
    settings.initialize()
    settings.setRenderScale(0.8)
    expect(JSON.parse(json)).toMatchObject({modOrder: ['amber'], targetFrameRate: 30})
    expect(JSON.parse(json)).not.toHaveProperty('texturePacks')
})

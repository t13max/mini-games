import {expect, it} from 'vitest'
import {SettingsManager} from '../core/settings/SettingsManager.ts'

it('设置按原版默认值加载, 限制范围, 写入失败时回退', () => {
    let json = '{"renderScale":2,"masterVolume":-1}'
    let fail = false
    const settings = SettingsManager.inst().setStorage({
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
    settings.update({renderScale: 0.1})
    expect(JSON.parse(json).renderScale).toBe(0.3)
    fail = true
    expect(() => settings.update({renderScale: 1})).toThrow('只读')
    expect(settings.values.renderScale).toBe(0.3)
    fail = false
    settings.reset()
    expect(settings.values.renderScale).toBe(1)
})

it('忽略历史设置中的未知字段并保留 Mod 顺序', () => {
    let json = JSON.stringify({texturePacks: ['old'], modOrder: ['amber'], targetFrameRate: 30})
    const settings = SettingsManager.inst().setStorage({
        read: () => json,
        write: value => {
            json = value
        }
    })
    settings.initialize()
    settings.update({renderScale: 0.8})
    expect(JSON.parse(json)).toMatchObject({modOrder: ['amber'], targetFrameRate: 30})
    expect(JSON.parse(json)).not.toHaveProperty('texturePacks')
})

it('批量设置统一限制范围, 一项校验失败时不保存其他改动', () => {
    let text = ''
    const settings = SettingsManager.inst().setStorage({
        read: () => null,
        write: value => {
            text = value
        }
    })
    settings.initialize()
    settings.update({renderDistance: 42, masterVolume: -1, mouseSensitivity: 20})
    expect(settings.values).toMatchObject({renderDistance: 18, masterVolume: 0, mouseSensitivity: 10})
    const saved = text
    expect(() => settings.update({renderScale: 0.5, targetFrameRate: 30.1})).toThrow('数值无效')
    expect(settings.values.renderScale).toBe(1)
    expect(text).toBe(saved)
})

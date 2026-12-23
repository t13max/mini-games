import {expect, it} from 'vitest'
import {SettingsManager} from '../gameplay/settings/SettingsManager.ts'
import {SettingsData} from '../gameplay/settings/SettingsData.ts'

it('旧设置使用宿主的黑白默认值, 手动关闭后重载保留, 重置恢复默认', () => {
    let json = '{"targetFrameRate":30}'
    const storage = {
        read: () => json,
        write: (value: string) => {
            json = value
        }
    }
    const settings = SettingsManager.inst().setStorage(storage, () => ({...new SettingsData(), isMonochrome: true}))
    settings.initialize()
    expect(settings.values).toMatchObject({isMonochrome: true, targetFrameRate: 30, concealment: 0.9})
    settings.update({isMonochrome: false, concealment: 0.43})
    settings.shutdown()
    settings.initialize()
    expect(settings.values).toMatchObject({isMonochrome: false, concealment: 0.43})
    settings.update({concealment: -1})
    expect(settings.values.concealment).toBe(0)
    settings.update({concealment: 2})
    expect(settings.values.concealment).toBe(1)
    settings.reset()
    expect(settings.values).toMatchObject({isMonochrome: true, concealment: 0.9})
    settings.setStorage({...storage, read: () => null}).initialize()
    expect(settings.values.isMonochrome).toBe(false)
})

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
        showFps: false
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
    let json = JSON.stringify({autoJump: true, modOrder: ['amber'], targetFrameRate: 30})
    const settings = SettingsManager.inst().setStorage({
        read: () => json,
        write: value => {
            json = value
        }
    })
    settings.initialize()
    settings.update({renderScale: 0.8})
    expect(JSON.parse(json)).toMatchObject({modOrder: ['amber'], targetFrameRate: 30})
    expect(JSON.parse(json)).not.toHaveProperty('autoJump')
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
    settings.update({masterVolume: -1, mouseSensitivity: 20})
    expect(settings.values).toMatchObject({masterVolume: 0, mouseSensitivity: 10})
    const saved = text
    expect(() => settings.update({renderScale: 0.5, targetFrameRate: 30.1})).toThrow('数值无效')
    expect(settings.values.renderScale).toBe(1)
    expect(text).toBe(saved)
})

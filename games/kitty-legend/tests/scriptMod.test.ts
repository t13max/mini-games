import {GmManager} from '../core/gameplay/gm/GmManager.ts'
import {GameEventBus} from '../core/event/GameEventBus.ts'
import {expect, it} from 'vitest'
import {strToU8, zipSync} from 'fflate'
import {parseZip} from '../core/mod/ContentMod.ts'
import {configureMods} from '../core/mod/ModRegistry.ts'
import {TrySelectStarterEvent} from '../core/event/Events.ts'

function readScript(source: string) {
    return parseZip(
        zipSync({
            'mod.json': strToU8(JSON.stringify({id: 'trial', sdk: 'logic.js'})),
            'logic.js': strToU8(source)
        })
    ).manifest
}

it('外部脚本只能访问指定事件字段和指令参数, 关闭与初始化失败时撤销注册', () => {
    GmManager.inst().initialize()
    const source = 'mod.on("trySelectStarter", e => e.templateId !== 1001);mod.command("hi",args=>"hello "+args[0]);'
    const mods = configureMods([readScript(source)])
    const allowed = (id: number) => GameEventBus.inst().fireTry(new TrySelectStarterEvent(id))
    mods.initialize()
    expect(allowed(1001)).toBe(false)
    expect(allowed(1002)).toBe(true)
    expect(GmManager.inst().execute({commandLine: 'trial.hi kitten'})).toMatchObject({
        success: true,
        data: {Data: 'hello kitten'}
    })
    mods.shutdown()
    expect(allowed(1001)).toBe(true)
    expect(GmManager.inst().execute({commandLine: 'trial.hi'}).success).toBe(false)
    expect(() => readScript(source + source)).toThrow('重复')
    expect(allowed(1001)).toBe(true)
    expect(GmManager.inst().execute({commandLine: 'trial.hi'}).success).toBe(false)
})

it('在注册前拒绝任意调用, 原型访问, 循环和未开放字段', () => {
    for (const source of [
        'while(true){}',
        'mod.log(window.name)',
        'mod.command("hi",a=>a.constructor)',
        'mod.on("onStarterSelected",e=>e.save)',
        'mod.command("hi",a=>fetch(a[0]))'
    ]) {
        expect(() => readScript(source)).toThrow()
    }
})

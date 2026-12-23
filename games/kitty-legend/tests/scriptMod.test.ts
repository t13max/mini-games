import {expect, it} from 'vitest'
import {strToU8, zipSync} from 'fflate'
import {GameBootstrap} from '../gameplay/GameBootstrap.ts'
import {GameEventBus} from '../gameplay/event/GameEventBus.ts'
import {TrySelectStarterEvent} from '../gameplay/event/Events.ts'
import {parseZip} from '../gameplay/mod/ModLoader.ts'
import {ModManager, prepareModsAsync} from '../gameplay/mod/ModManager.ts'

function archive(entry: string, source: string) {
    return parseZip(
        zipSync({
            'mod.json': strToU8(JSON.stringify({id: 'trial', entry})),
            [entry]: strToU8(source)
        })
    )
}

it.each(['ts', 'js'])('外部 %s 入口使用游戏事件类, 支持循环与正常卸载', async extension => {
    const declaration = extension === 'ts' ? 'const blocked: number[]' : 'const blocked'
    const pack = archive(
        'logic.' + extension,
        declaration +
            ` = [1001, 1003]
        export default function({ModBase, GameEventBus, TrySelectStarterEvent}) {
            return class extends ModBase {
                initialize() {
                    this.off = GameEventBus.inst().register(TrySelectStarterEvent, event => {
                        for (const id of blocked) if (id === event.templateId) event.cancel()
                    })
                }
                shutdown() {
                    this.off()
                }
            }
        }
    `
    )
    const game = GameBootstrap.inst()
    const content = await prepareModsAsync([pack], {})
    const allowed = (id: number) => GameEventBus.inst().try(new TrySelectStarterEvent(id))
    try {
        game.start(content)
        expect(ModManager.inst().getMod('trial')?.name).toBe('trial')
        expect(allowed(1001)).toBe(false)
        expect(allowed(1002)).toBe(true)
        expect(allowed(1003)).toBe(false)
        ModManager.inst().shutdown()
        expect(allowed(1001)).toBe(true)
    } finally {
        game.shutdown()
    }
})

it('入口语法错误与无效导出在启用前报错', async () => {
    await expect(prepareModsAsync([archive('logic.ts', 'const value: =')], {})).rejects.toThrow('logic.ts')
    await expect(prepareModsAsync([archive('logic.js', 'export default 1')], {})).rejects.toThrow('默认导出')
})

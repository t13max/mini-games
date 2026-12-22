import {GmManager} from '../gameplay/gm/GmManager.ts'
import {GameEventBus} from '../event/GameEventBus.ts'
import {
    TrySelectStarterEvent,
    OnStarterSelectedEvent,
    OnSaveDataChangedEvent,
    OnRewardReceivedEvent
} from '../event/Events.ts'
import {SCRIPT_EVENT, type ScriptHook} from './ScriptHooks.ts'
import {ModBase} from './ModBase.ts'
import type {ModManifest} from './ModManager.ts'

/**
 * 脚本可读取和返回的标量.
 */
export type Scalar = string | number | boolean
/**
 * 从只读字段计算表达式结果.
 */
export type Formula = (fields: ReadonlyMap<string, Scalar>) => Scalar
/**
 * 校验后的单条脚本注册指令.
 */
export type ScriptAction =
    | {kind: 'log'; text: string}
    | {kind: 'command'; name: string; run: Formula}
    | {kind: 'on'; name: ScriptHook; run: Formula}

/**
 * 解析结果只属于本次加载的清单, 不接受 JSON 注入的可执行入口.
 */
const scripts = new WeakMap<ModManifest, readonly ScriptAction[]>()

/**
 * 将已验证的指令绑定到当前数据包.
 */
export function bindScript(manifest: ModManifest, actions: readonly ScriptAction[]) {
    const commands = new Set<string>()
    for (const action of actions) {
        if (action.kind !== 'command') continue
        const key = action.name.toLowerCase()
        if (commands.has(key)) throw Error('GM 指令名重复')
        commands.add(key)
    }
    scripts.set(manifest, actions)
}

/**
 * 外部逻辑 Mod. 表达式只能读取宿主显式复制的标量.
 */
export class ScriptMod extends ModBase {
    private readonly cleanup: (() => void)[] = []

    private readonly actions: readonly ScriptAction[]

    constructor(manifest: ModManifest) {
        super(manifest)
        const actions = scripts.get(manifest)
        if (!actions) throw Error('逻辑 Mod 尚未验证')
        this.actions = actions
    }

    /**
     * 注册指令与事件, 由 ModManager 在装配失败时逆序回滚.
     */
    override initialize() {
        const events = GameEventBus.inst()
        const gm = GmManager.inst()
        for (const action of this.actions) {
            if (action.kind === 'log') {
                this.log(action.text)
                continue
            }
            const {name, run} = action
            if (action.kind === 'command') {
                this.cleanup.push(
                    gm.register(this.id + '.' + name, args => {
                        const fields = new Map<string, Scalar>([['length', args.length]])
                        args.slice(0, 16).forEach((value, index) => fields.set(String(index), value.slice(0, 512)))
                        return {success: true, data: run(fields)}
                    })
                )
                continue
            }
            switch (action.name) {
                case SCRIPT_EVENT.TrySelectStarter:
                    this.cleanup.push(
                        events.register(TrySelectStarterEvent, event => {
                            if (run(new Map([['templateId', event.templateId]])) === false) event.cancel()
                        })
                    )
                    break
                case SCRIPT_EVENT.OnStarterSelected:
                    this.cleanup.push(
                        events.register(OnStarterSelectedEvent, event =>
                            this.log(
                                String(
                                    run(
                                        new Map([
                                            ['templateId', event.templateId],
                                            ['unitId', event.unitId]
                                        ])
                                    )
                                )
                            )
                        )
                    )
                    break
                case SCRIPT_EVENT.OnSaveDataChanged:
                    this.cleanup.push(
                        events.register(OnSaveDataChangedEvent, event =>
                            this.log(String(run(new Map([['name', event.name]]))))
                        )
                    )
                    break
                case SCRIPT_EVENT.OnRewardReceived:
                    this.cleanup.push(
                        events.register(OnRewardReceivedEvent, event =>
                            this.log(String(run(new Map([['rewardId', event.rewardId]]))))
                        )
                    )
                    break
            }
        }
    }

    /**
     * 解除所有指令和监听器.
     */
    override shutdown() {
        for (const release of this.cleanup.splice(0).reverse()) release()
    }
}

import {SaveManager} from '../../gameplay/save/SaveManager.ts'
import {PlayerManager} from '../../gameplay/player/PlayerManager.ts'
import {ErrorCode} from '../../gameplay/defines/ErrorCode.ts'
import * as Log from '../../framework/logging/Log.ts'
import {GameBootstrap} from '../../gameplay/GameBootstrap.ts'
import {version} from '../../package.json'
import {parseOptions} from './core/CommandParser.ts'
import {runCommandsAsync} from './core/CommandDispatcher.ts'

interface Options {
    args: string[]

    ask: (prompt: string) => Promise<string>

    load: () => unknown

    save: (data: unknown) => void
}

/**
 * Web 和 CLI 共用游戏逻辑. 只读查询不会自动创建玩家存档.
 */
export async function runCli(options: Options) {
    const quiet = Log.setQuiet(options.args.some(arg => arg === '--quiet' || arg === '-q'))
    try {
        await executeCliAsync(options)
    } catch (error) {
        if (options.args.some(arg => arg === '--json' || arg === '-j') && error instanceof Error) {
            const code = 'errorCode' in error ? error.errorCode : ErrorCode[ErrorCode.InvalidArgument]
            console.log(JSON.stringify({Success: false, ErrorCode: code, Message: error.message}))
        }
        throw error
    } finally {
        Log.setQuiet(quiet)
    }
}

async function executeCliAsync(options: Options) {
    const parsed = parseOptions(options.args)
    const {args, name, modPath} = parsed
    if (args[0] === '--version') {
        console.log(version)
        return
    }
    const content = modPath ? await (await import('./mod/ModLoader.ts')).openModsAsync(modPath) : undefined
    const {load, save} = content ?? options
    const script = ['script', 'scr'].includes(args[0] ?? '')
    let pending: unknown
    // 脚本中的命令共用内存快照, 全部执行及清理成功后再持久化.
    const bootstrap = GameBootstrap.inst()
    let output: string | undefined
    try {
        bootstrap.start(content)
        SaveManager.inst().open(
            {
                load,
                save: script
                    ? value => {
                          pending = value
                      }
                    : save,
                now: () => Math.floor(Date.now() / 1000)
            },
            name
        )
        content?.publishRegistry()
        if (script && !PlayerManager.inst().getGameOverview()) {
            const created = SaveManager.inst().create({name, seed: Date.now() | 0})
            if (!created.success) throw Error(created.message)
        }
        output = await runCommandsAsync(args, options.ask, content, parsed)
    } finally {
        bootstrap.shutdown()
    }
    if (pending !== undefined) save(pending)
    if (output) console.log(output)
}

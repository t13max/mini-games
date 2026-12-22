import {Log} from '../logging/Log.ts'
import type {ModManifest} from './ModManager.ts'
import type {GameSession} from '../GameSession.ts'
import type {IMod} from './IMod.ts'

/**
 * 通过当前游戏上下文注入服务. 入口实例只属于本次存档会话.
 */
export abstract class ModBase implements IMod {

    constructor(private readonly manifest: ModManifest, protected readonly context: GameSession) {}

    /**
     * 清单中的唯一标识.
     */
    get id() {
        return this.manifest.id
    }

    /**
     * 清单中的显示名称.
     */
    get name() {
        return this.manifest.name
    }

    /**
     * CLI 将日志与 JSON 标准输出分开, 网页写入开发者控制台.
     */
    protected log(message: string) {
        const line = '[' + this.id + '] ' + message
        Log.info(line)
    }

    /**
     * 初始化入口.
     */
    abstract initialize(): void

    /**
     * 清理本实例的资源.
     */
    abstract shutdown(): void
}

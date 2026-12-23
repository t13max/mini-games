import * as Log from '../logging/Log.ts'
import type {ModManifest} from './ModManifest.ts'
import type {IMod} from './IMod.ts'

/**
 * 逻辑扩展入口. 按清单加载和卸载.
 */
export abstract class ModBase implements IMod {

    constructor(private readonly manifest: ModManifest) {}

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

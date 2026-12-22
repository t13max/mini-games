import {createModManager} from './mod/ModRegistry.ts'
import {GameLifecycleManager} from './GameLifecycleManager.ts'
import {TickManager} from './service/TickManager.ts'
import type {GameSession} from './GameSession.ts'
import type {ModManifest} from './mod/ModManager.ts'

/**
 * 游戏引导器. 每个 Web 或 CLI 会话独立持有服务和时钟.
 */
export class GameBootstrap {
    private readonly ticks = new TickManager()

    private readonly lifecycle: GameLifecycleManager

    /**
     * 当前会话的 Mod 列表和顺序管理.
     */
    readonly mods

    constructor(session: GameSession, manifests?: readonly ModManifest[]) {
        this.mods = createModManager(session, manifests)
        this.lifecycle = GameLifecycleManager.create(session, manifests, this.ticks, this.mods)
    }

    /**
     * 当前游戏公共服务是否已经初始化.
     */
    get initialized() {
        return this.lifecycle.isInitialized
    }

    /**
     * 按依赖顺序启动公共服务.
     */
    awake() {
        this.lifecycle.initialize()
    }

    /**
     * 按宿主经过的秒数推进固定逻辑帧.
     */
    update(deltaTime: number) {
        if (this.initialized) this.ticks.update(deltaTime)
    }

    /**
     * 逆序释放当前会话的服务.
     */
    onDestroy() {
        this.lifecycle.shutdown()
    }
}

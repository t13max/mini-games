import {CombatManager} from './combat/CombatManager.ts'
import {ServiceBase} from './service/ServiceBase.ts'
import {TickManager} from './service/TickManager.ts'
import type {GameSession} from './GameSession.ts'
import type {ModManifest} from './mod/ModManager.ts'
import {createModManager} from './mod/ModRegistry.ts'

/**
 * 按照依赖顺序管理公共游戏服务的初始化和关闭.
 */
export class GameLifecycleManager extends ServiceBase {
    private readonly started: ServiceBase[] = []

    private initialized = false

    constructor(private readonly services: readonly ServiceBase[]) {
        super()
    }

    /**
     * 装配一次游戏会话. 清单与配置在创建存档上下文前已完成解析.
     */
    static create(
        session: GameSession,
        manifests?: readonly ModManifest[],
        ticks = new TickManager(),
        mods = createModManager(session, manifests)
    ) {
        return new GameLifecycleManager([
            session.events,
            session.saves,
            session.player,
            ticks,
            new CombatManager(ticks),
            session.gm,
            mods
        ])
    }

    /**
     * 公共游戏服务是否已经完成初始化.
     */
    get isInitialized() {
        return this.initialized
    }

    /**
     * 按照依赖顺序初始化公共游戏服务.
     */
    override initialize() {
        if (this.initialized) return
        try {
            for (const service of this.services) {
                this.started.push(service)
                service.initialize()
            }
            this.initialized = true
        } catch (cause) {
            try {
                this.shutdownServices()
            } catch (cleanup) {
                throw new AggregateError([cause, cleanup], '公共游戏服务初始化失败, 回滚关闭时也发生异常')
            }
            throw cause
        }
    }

    /**
     * 按照依赖关系的相反顺序关闭公共游戏服务.
     */
    override shutdown() {
        if (!this.initialized) return
        this.initialized = false
        this.shutdownServices()
    }

    private shutdownServices() {
        const errors: unknown[] = []
        for (const service of this.started.splice(0).reverse()) {
            try {
                service.shutdown()
            } catch (error) {
                errors.push(error)
            }
        }
        if (errors.length) throw new AggregateError(errors, '公共游戏服务关闭失败')
    }
}

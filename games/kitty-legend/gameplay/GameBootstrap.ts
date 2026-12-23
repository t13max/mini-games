import {SaveManager} from './save/SaveManager.ts'
import {GmManager} from './gm/GmManager.ts'
import {TemplateManager} from './template/TemplateManager.ts'
import {ModManager, type PreparedMods} from './mod/ModManager.ts'
import {GameEventBus} from './event/GameEventBus.ts'
import {DataManager} from './data/DataManager.ts'
import {CombatManager} from './combat/CombatManager.ts'
import {ServiceBase} from '../framework/service/ServiceBase.ts'
import {TickManager} from '../framework/tick/TickManager.ts'
import {ContentRegistry} from '../framework/registry/ContentRegistry.ts'
import {RegistryManager} from './registry/RegistryManager.ts'

/**
 * 按依赖顺序启动服务. 关闭时只逆序释放本次启动过的服务.
 */
export class GameBootstrap extends ServiceBase {
    private readonly started: ServiceBase[] = []

    private content?: PreparedMods

    /**
     * 重复进入相同配置时保留当前服务.
     */
    start(content?: PreparedMods) {
        if (this.isInitialized && this.content === content) return
        this.shutdown()
        this.content = content
        this.initialize()
    }

    /**
     * 所有服务是否已启动.
     */
    get isInitialized() {
        return this.initialized
    }

    private initialized = false

    /**
     * 注册的服务即使部分初始化失败也要参与清理.
     */
    override initialize() {
        if (this.initialized) return
        try {
            this.startService(ContentRegistry.inst())
            this.startService(TemplateManager.inst())
            this.startService(RegistryManager.inst())
            this.startService(GameEventBus.inst())
            this.startService(DataManager.inst())
            this.startService(SaveManager.inst())
            this.startService(TickManager.inst())
            this.startService(GmManager.inst())
            this.startService(CombatManager.inst())
            ModManager.inst().bind(this.content)
            this.startService(ModManager.inst())
            this.initialized = true
        } catch (cause) {
            try {
                this.shutdown()
            } catch (cleanup) {
                throw new AggregateError([cause, cleanup], '公共游戏服务初始化失败, 回滚关闭时也发生异常')
            }
            throw cause
        }
    }

    private startService(service: ServiceBase) {
        this.started.push(service)
        service.initialize()
    }

    /**
     * 单个服务关闭失败时仍释放剩余服务.
     */
    override shutdown() {
        this.initialized = false
        this.content = undefined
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

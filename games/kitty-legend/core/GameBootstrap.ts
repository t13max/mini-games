import {SaveManager} from './gameplay/save/SaveManager.ts'
import {GmManager} from './gameplay/gm/GmManager.ts'
import {TemplateManager} from './template/TemplateManager.ts'
import {ModManager, type ModManifest} from './mod/ModManager.ts'
import {GameEventBus} from './event/GameEventBus.ts'
import {DataManager} from './data/DataManager.ts'
import {CombatManager} from './combat/CombatManager.ts'
import {ServiceBase} from './service/ServiceBase.ts'
import {TickManager} from './service/TickManager.ts'
import {configureMods} from './mod/ModRegistry.ts'
import {vanillaTables, type GameTables} from './template/GameTables.ts'

/**
 * 按照依赖顺序管理公共游戏服务的初始化和关闭.
 */
export class GameBootstrap extends ServiceBase {
    private initialized = false

    private services() {
        return [
            TemplateManager.inst(),
            GameEventBus.inst(),
            DataManager.inst(),
            SaveManager.inst(),
            TickManager.inst(),
            CombatManager.inst(),
            GmManager.inst(),
            ModManager.inst()
        ]
    }

    /**
     * 只在首次启动和切换 Mod 时装载配置与逻辑入口.
     */
    start(content?: {tables: GameTables; manifests?: readonly ModManifest[]; keys?: ReadonlyMap<string, number>}) {
        const tables = content?.tables ?? vanillaTables
        if (this.initialized && TemplateManager.inst().tables === tables) return
        this.shutdown()
        TemplateManager.inst().setTables(tables, content?.keys)
        configureMods(content?.manifests)
        this.initialize()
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
        const started: ServiceBase[] = []
        try {
            for (const service of this.services()) {
                started.push(service)
                service.initialize()
            }
            this.initialized = true
        } catch (cause) {
            try {
                this.shutdownServices(started)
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
        this.shutdownServices(this.services())
    }

    private shutdownServices(services: ServiceBase[]) {
        const errors: unknown[] = []
        for (const service of services.reverse()) {
            try {
                service.shutdown()
            } catch (error) {
                errors.push(error)
            }
        }
        if (errors.length) throw new AggregateError(errors, '公共游戏服务关闭失败')
    }
}

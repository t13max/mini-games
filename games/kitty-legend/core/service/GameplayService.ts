import {ServiceBase} from './ServiceBase.ts'
import type {SaveData} from '../data/Datas.ts'
import type {GameTables} from '../template/GameTables.ts'

type ServiceType<T extends GameplayService> = new (save: SaveData, tables: GameTables) => T

/**
 * 每个事务副本独立装配服务. 回滚时随副本一起释放, 不能把临时服务写入存档.
 */
const scopes = new WeakMap<SaveData, WeakMap<GameTables, Map<ServiceType<GameplayService>, GameplayService>>>()

/**
 * 只在同一份存档及生效配置内复用管理器. 查询和写入均以调用方提供的快照为准.
 */
export function gameplay<T extends GameplayService>(save: SaveData, tables: GameTables, type: ServiceType<T>): T {
    let configurations = scopes.get(save)
    if (!configurations) {
        configurations = new WeakMap()
        scopes.set(save, configurations)
    }
    let services = configurations.get(tables)
    if (!services) {
        services = new Map()
        configurations.set(tables, services)
    }
    const existing = services.get(type)
    if (existing instanceof type) return existing
    const service = new type(save, tables)
    service.initialize()
    services.set(type, service)
    return service
}

/**
 * 丢弃事务或关闭会话时按装配逆序释放服务.
 */
export function releaseGameplay(save: SaveData, tables: GameTables) {
    const configurations = scopes.get(save)
    const services = configurations?.get(tables)
    if (!services) return
    configurations!.delete(tables)
    for (const service of [...services.values()].reverse()) service.shutdown()
}

/**
 * 玩法服务只持有当前快照和配置. 存盘, 脏标记及提交后的事件由 SaveManager 统一处理.
 */
export abstract class GameplayService extends ServiceBase {
    constructor(protected readonly save: SaveData, protected readonly tables: GameTables) {
        super()
    }

    protected getService<T extends GameplayService>(type: ServiceType<T>) {
        return gameplay(this.save, this.tables, type)
    }

    /**
     * 释放事务中的玩法服务.
     */
    shutdown() {}
}
